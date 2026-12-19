import { describe, expect, it, vi, beforeEach } from "vitest";
import { aiChatRequestSchema } from "./validation";
import { streamAiChat, AiRequestError, truncateAfterLastUser } from "./aiStream";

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
});
