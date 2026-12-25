import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  aiActionRequestSchema,
  aiChatRequestSchema,
} from "./validation";
import {
  streamAiAction,
  streamAiChat,
  AiRequestError,
  truncateAfterLastUser,
} from "./aiStream";

// ---------- Request schema ----------

describe("aiChatRequestSchema", () => {
  const msg = (role: "user" | "assistant", content = "hi") => ({ role, content });

  it("accepts a transcript ending with a user message", () => {
    const result = aiChatRequestSchema.safeParse({
      messages: [msg("user", "q1"), msg("assistant", "a1"), msg("user", "q2")],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty messages array", () => {
    expect(aiChatRequestSchema.safeParse({ messages: [] }).success).toBe(false);
  });

  it("rejects more than 24 messages", () => {
    const messages = Array.from({ length: 25 }, (_, i) =>
      msg(i % 2 === 0 ? "user" : "assistant")
    );
    messages[messages.length - 1] = msg("user");
    expect(aiChatRequestSchema.safeParse({ messages }).success).toBe(false);
  });

  it("rejects roles outside user/assistant", () => {
    expect(
      aiChatRequestSchema.safeParse({
        messages: [{ role: "system", content: "x" }],
      }).success
    ).toBe(false);
  });

  it("rejects when the last message is not from the user", () => {
    expect(
      aiChatRequestSchema.safeParse({
        messages: [msg("user"), msg("assistant")],
      }).success
    ).toBe(false);
  });

  it("rejects empty or over-long message content", () => {
    expect(
      aiChatRequestSchema.safeParse({ messages: [msg("user", "")] }).success
    ).toBe(false);
    expect(
      aiChatRequestSchema.safeParse({ messages: [msg("user", "x".repeat(4001))] })
        .success
    ).toBe(false);
  });

  it("accepts a cuid conversationId and rejects malformed ones", () => {
    const cuid = `c${"a".repeat(24)}`;
    expect(
      aiChatRequestSchema.safeParse({
        messages: [msg("user")],
        conversationId: cuid,
      }).success
    ).toBe(true);
    expect(
      aiChatRequestSchema.safeParse({
        messages: [msg("user")],
        conversationId: "not-a-cuid",
      }).success
    ).toBe(false);
    expect(
      aiChatRequestSchema.safeParse({
        messages: [msg("user")],
        conversationId: 42,
      }).success
    ).toBe(false);
  });
});

// ---------- Action request schema ----------

describe("aiActionRequestSchema", () => {
  it("accepts explain_verse with book/chapter/verse", () => {
    expect(
      aiActionRequestSchema.safeParse({
        action: "explain_verse",
        book: "John",
        chapter: 3,
        verse: 16,
      }).success
    ).toBe(true);
  });

  it("accepts summarize_notes without a verse", () => {
    expect(
      aiActionRequestSchema.safeParse({
        action: "summarize_notes",
        book: "Romans",
        chapter: 8,
      }).success
    ).toBe(true);
  });

  it("rejects unknown books and out-of-range chapters", () => {
    expect(
      aiActionRequestSchema.safeParse({
        action: "explain_verse",
        book: "Notabook",
        chapter: 1,
        verse: 1,
      }).success
    ).toBe(false);
    expect(
      aiActionRequestSchema.safeParse({
        action: "explain_verse",
        book: "John",
        chapter: 22, // John has 21 chapters
        verse: 1,
      }).success
    ).toBe(false);
  });

  it("requires verse for verse actions and rejects bad verse numbers", () => {
    expect(
      aiActionRequestSchema.safeParse({
        action: "cross_references",
        book: "John",
        chapter: 3,
      }).success
    ).toBe(false);
    expect(
      aiActionRequestSchema.safeParse({
        action: "explain_verse",
        book: "John",
        chapter: 3,
        verse: 0,
      }).success
    ).toBe(false);
    expect(
      aiActionRequestSchema.safeParse({
        action: "explain_verse",
        book: "John",
        chapter: 3,
        verse: 1.5,
      }).success
    ).toBe(false);
  });

  it("accepts an optional cuid conversationId", () => {
    const cuid = `c${"a".repeat(24)}`;
    expect(
      aiActionRequestSchema.safeParse({
        action: "explain_verse",
        book: "John",
        chapter: 3,
        verse: 16,
        conversationId: cuid,
      }).success
    ).toBe(true);
    expect(
      aiActionRequestSchema.safeParse({
        action: "explain_verse",
        book: "John",
        chapter: 3,
        verse: 16,
        conversationId: "bogus",
      }).success
    ).toBe(false);
  });

  it("rejects unknown action names", () => {
    expect(
      aiActionRequestSchema.safeParse({
        action: "delete_everything",
        book: "John",
        chapter: 3,
        verse: 1,
      }).success
    ).toBe(false);
  });
});

// ---------- truncateAfterLastUser ----------

describe("truncateAfterLastUser", () => {
  const msg = (role: "user" | "assistant", content: string) => ({ role, content });

  it("drops everything after the last user message", () => {
    const messages = [
      msg("user", "q1"),
      msg("assistant", "a1"),
      msg("user", "q2"),
      msg("assistant", "partial"),
    ];
    expect(truncateAfterLastUser(messages)).toEqual([
      msg("user", "q1"),
      msg("assistant", "a1"),
      msg("user", "q2"),
    ]);
  });

  it("returns an empty array when there is no user message", () => {
    expect(truncateAfterLastUser([msg("assistant", "a")])).toEqual([]);
  });
});

// ---------- streamAiChat (client stream reader) ----------

function sseResponse(body: string, init?: ResponseInit): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(body));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
    ...init,
  });
}

describe("streamAiChat", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("appends token deltas and resolves on done", async () => {
    const body =
      'data: {"type":"token","text":"Hello"}\n\n' +
      'data: {"type":"token","text":" world"}\n\n' +
      'data: {"type":"done"}\n\n';
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse(body)));

    const tokens: string[] = [];
    await streamAiChat([{ role: "user", content: "hi" }], {
      onToken: (t) => tokens.push(t),
    });
    expect(tokens).toEqual(["Hello", " world"]);

    const fetchMock = vi.mocked(fetch);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      messages: [{ role: "user", content: "hi" }],
    });
  });

  it("handles events split across stream chunks", async () => {
    const full =
      'data: {"type":"token","text":"Hel"}\n\ndata: {"type":"token","text":"lo"}\n\n';
    const mid = Math.floor(full.length / 2);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const enc = new TextEncoder();
        controller.enqueue(enc.encode(full.slice(0, mid)));
        controller.enqueue(enc.encode(full.slice(mid)));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
      )
    );

    const tokens: string[] = [];
    await streamAiChat([{ role: "user", content: "hi" }], {
      onToken: (t) => tokens.push(t),
    });
    expect(tokens).toEqual(["Hel", "lo"]);
  });

  it("throws AiRequestError on an error event", async () => {
    const body = 'data: {"type":"error","message":"interrupted"}\n\n';
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse(body)));

    await expect(
      streamAiChat([{ role: "user", content: "hi" }], { onToken: () => {} })
    ).rejects.toMatchObject({ name: "AiRequestError", message: "interrupted" });
  });

  it("surfaces JSON error bodies and Retry-After on non-OK responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Too many requests." }), {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": "42",
          },
        })
      )
    );

    const err = await streamAiChat([{ role: "user", content: "hi" }], {
      onToken: () => {},
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AiRequestError);
    expect((err as AiRequestError).status).toBe(429);
    expect((err as AiRequestError).retryAfterSeconds).toBe(42);
    expect((err as AiRequestError).message).toBe("Too many requests.");
  });

  it("streamAiAction posts only structured context", async () => {
    const body = 'data: {"type":"token","text":"ok"}\n\n';
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse(body)));

    await streamAiAction(
      { action: "explain_verse", book: "John", chapter: 3, verse: 16 },
      { onToken: () => {} }
    );

    const fetchMock = vi.mocked(fetch);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      action: "explain_verse",
      book: "John",
      chapter: 3,
      verse: 16,
    });
  });

  it("sends conversationId and reports it via onDone", async () => {
    const cuid = `c${"a".repeat(24)}`;
    const body = `data: {"type":"done","conversationId":"${cuid}"}\n\n`;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse(body)));

    const done: { conversationId?: string }[] = [];
    await streamAiChat(
      [{ role: "user", content: "hi" }],
      { onToken: () => {}, onDone: (info) => done.push(info) },
      cuid
    );

    expect(done).toEqual([{ conversationId: cuid }]);
    const fetchMock = vi.mocked(fetch);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      messages: [{ role: "user", content: "hi" }],
      conversationId: cuid,
    });
  });

  it("forwards meta events to onMeta", async () => {
    const body =
      'data: {"type":"meta","truncatedNotes":true}\n\n' +
      'data: {"type":"token","text":"hi"}\n\n';
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sseResponse(body)));

    const meta: unknown[] = [];
    await streamAiChat([{ role: "user", content: "hi" }], {
      onToken: () => {},
      onMeta: (m) => meta.push(m),
    });
    expect(meta).toEqual([{ truncatedNotes: true }]);
  });
});
