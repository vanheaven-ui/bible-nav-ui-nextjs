import { describe, expect, it, vi, beforeEach } from "vitest";

const authMock = vi.hoisted(() => vi.fn());
const conversationFindFirst = vi.hoisted(() => vi.fn());
const conversationDeleteMany = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    conversation: {
      findFirst: conversationFindFirst,
      deleteMany: conversationDeleteMany,
    },
  },
}));

import { GET, DELETE } from "./route";

const CUID = `c${"d".repeat(24)}`;
const ctx = { params: Promise.resolve({ id: CUID }) };
const badCtx = { params: Promise.resolve({ id: "not-a-cuid" }) };

function req(ip: string): Request {
  return new Request(`http://localhost/api/ai/conversations/${CUID}`, {
    headers: { "x-forwarded-for": ip },
  });
}

describe("GET /api/ai/conversations/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
  });

  it("returns 401 without a session", async () => {
    authMock.mockResolvedValue(null);
    const res = await GET(req("1.1.1.1") as never, ctx as never);
    expect(res.status).toBe(401);
  });

  it("returns 400 for a malformed id", async () => {
    const res = await GET(req("1.1.1.2") as never, badCtx as never);
    expect(res.status).toBe(400);
  });

  it("returns 404 when the conversation belongs to another user", async () => {
    conversationFindFirst.mockResolvedValue(null);
    const res = await GET(req("1.1.1.3") as never, ctx as never);
    expect(res.status).toBe(404);
    expect(conversationFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: CUID, userId: "user-1" } })
    );
  });

  it("returns the conversation with its messages", async () => {
    conversationFindFirst.mockResolvedValue({
      id: CUID,
      title: "Chat",
      messages: [
        { id: "m1", role: "user", content: "hi", createdAt: "2026-01-01" },
        { id: "m2", role: "assistant", content: "hello", createdAt: "2026-01-01" },
      ],
    });
    const res = await GET(req("1.1.1.4") as never, ctx as never);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.conversation.id).toBe(CUID);
    expect(body.messages).toHaveLength(2);
  });
});

describe("DELETE /api/ai/conversations/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
  });

  it("returns 404 for a conversation the user does not own", async () => {
    conversationDeleteMany.mockResolvedValue({ count: 0 });
    const res = await DELETE(req("2.2.2.1") as never, ctx as never);
    expect(res.status).toBe(404);
    expect(conversationDeleteMany).toHaveBeenCalledWith({
      where: { id: CUID, userId: "user-1" },
    });
  });

  it("deletes an owned conversation", async () => {
    conversationDeleteMany.mockResolvedValue({ count: 1 });
    const res = await DELETE(req("2.2.2.2") as never, ctx as never);
    expect(res.status).toBe(200);
  });
});
