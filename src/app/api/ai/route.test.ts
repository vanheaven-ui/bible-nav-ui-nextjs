import { describe, expect, it, vi, beforeEach } from "vitest";

const authMock = vi.hoisted(() => vi.fn());
const streamGeminiText = vi.hoisted(() => vi.fn());
const conversationFindFirst = vi.hoisted(() => vi.fn());
const conversationCreate = vi.hoisted(() => vi.fn());
const conversationUpdate = vi.hoisted(() => vi.fn());
const messageCount = vi.hoisted(() => vi.fn());
const messageCreate = vi.hoisted(() => vi.fn());
const transaction = vi.hoisted(() =>
  vi.fn((ops: Promise<unknown>[]) => Promise.all(ops))
);

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/gemini", () => ({ streamGeminiText }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    conversation: {
      findFirst: conversationFindFirst,
      create: conversationCreate,
      update: conversationUpdate,
    },
    message: { count: messageCount, create: messageCreate },
    $transaction: transaction,
  },
}));

import { POST } from "./route";

const CUID = `c${"b".repeat(24)}`;
let ipCounter = 0;

function chatRequest(body: unknown): Request {
  ipCounter += 1;
  return new Request("http://localhost/api/ai", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": `10.0.0.${ipCounter}`,
    },
    body: JSON.stringify(body),
  });
}

function okStream(...chunks: string[]) {
  return (async function* () {
    for (const c of chunks) yield c;
  })();
}

function failingStream() {
  return (async function* () {
    yield "partial";
    throw new Error("gemini exploded");
  })();
}

describe("POST /api/ai persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = "test-key";
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    conversationCreate.mockResolvedValue({ id: CUID });
    conversationUpdate.mockResolvedValue({});
    messageCount.mockResolvedValue(0);
    messageCreate.mockResolvedValue({});
  });

  it("saves the user and assistant messages after a successful stream", async () => {
    streamGeminiText.mockReturnValue(okStream("Hello", " world"));

    const res = await POST(
      chatRequest({ messages: [{ role: "user", content: "What is love?" }] })
    );
    expect(res.status).toBe(200);
    const text = await res.text();

    expect(text).toContain('"type":"done"');
    expect(text).toContain(`"conversationId":"${CUID}"`);
    expect(messageCreate).toHaveBeenCalledTimes(2);
    expect(messageCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({ role: "user", content: "What is love?" }),
      })
    );
    expect(messageCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          role: "assistant",
          content: "Hello world",
        }),
      })
    );
  });

  it("does not save anything when the stream fails mid-answer", async () => {
    streamGeminiText.mockReturnValue(failingStream());

    const res = await POST(
      chatRequest({ messages: [{ role: "user", content: "hi" }] })
    );
    const text = await res.text();

    expect(text).toContain('"type":"error"');
    expect(text).not.toContain('"type":"done"');
    expect(conversationCreate).not.toHaveBeenCalled();
    expect(messageCreate).not.toHaveBeenCalled();
  });

  it("returns 404 for a conversationId owned by someone else", async () => {
    conversationFindFirst.mockResolvedValue(null);

    const res = await POST(
      chatRequest({
        messages: [{ role: "user", content: "hi" }],
        conversationId: CUID,
      })
    );

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Conversation not found." });
    expect(streamGeminiText).not.toHaveBeenCalled();
  });

  it("appends to an owned conversation", async () => {
    conversationFindFirst.mockResolvedValue({ id: CUID });
    streamGeminiText.mockReturnValue(okStream("Sure"));

    const res = await POST(
      chatRequest({
        messages: [{ role: "user", content: "follow up" }],
        conversationId: CUID,
      })
    );
    const text = await res.text();

    expect(text).toContain(`"conversationId":"${CUID}"`);
    expect(conversationCreate).not.toHaveBeenCalled();
    expect(messageCreate).toHaveBeenCalledTimes(2);
  });

  it("still answers when persistence fails", async () => {
    streamGeminiText.mockReturnValue(okStream("Answer"));
    messageCreate.mockRejectedValue(new Error("db down"));

    const res = await POST(
      chatRequest({ messages: [{ role: "user", content: "hi" }] })
    );
    const text = await res.text();

    expect(text).toContain('"type":"token"');
    expect(text).toContain('"type":"done"');
    expect(text).not.toContain('"conversationId"');
  });
});
