import { describe, expect, it, vi, beforeEach } from "vitest";

const authMock = vi.hoisted(() => vi.fn());
const conversationFindMany = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/prisma", () => ({
  prisma: { conversation: { findMany: conversationFindMany } },
}));

import { NextRequest } from "next/server";
import { GET } from "./route";

const CUID = `c${"e".repeat(24)}`;

function req(query = ""): NextRequest {
  return new NextRequest(`http://localhost/api/ai/conversations${query}`);
}

describe("GET /api/ai/conversations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
  });

  it("returns 401 without a session", async () => {
    authMock.mockResolvedValue(null);
    const res = await GET(req() as never);
    expect(res.status).toBe(401);
  });

  it("returns 400 for a malformed cursor or limit", async () => {
    expect((await GET(req("?cursor=bad") as never)).status).toBe(400);
    expect((await GET(req("?limit=21") as never)).status).toBe(400);
    expect((await GET(req("?limit=abc") as never)).status).toBe(400);
    expect(conversationFindMany).not.toHaveBeenCalled();
  });

  it("lists conversations scoped to the user, newest first", async () => {
    conversationFindMany.mockResolvedValue([
      {
        id: CUID,
        title: "John 3 study",
        book: "John",
        chapter: 3,
        verse: null,
        action: "explain_verse",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-02T00:00:00Z",
        _count: { messages: 4 },
      },
    ]);

    const res = await GET(req("?limit=20") as never);
    expect(res.status).toBe(200);
    expect(conversationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        orderBy: { updatedAt: "desc" },
        take: 21,
      })
    );
    const body = await res.json();
    expect(body.conversations).toHaveLength(1);
    expect(body.conversations[0].messageCount).toBe(4);
    expect(body.nextCursor).toBeNull();
  });

  it("paginates with a cursor when more results exist", async () => {
    const rows = Array.from({ length: 21 }, (_, i) => ({
      id: `c${String(i).padStart(24, "0")}`,
      title: null,
      book: null,
      chapter: null,
      verse: null,
      action: null,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      _count: { messages: 0 },
    }));
    conversationFindMany.mockResolvedValue(rows);

    const res = await GET(req() as never);
    const body = await res.json();
    expect(body.conversations).toHaveLength(20);
    expect(body.nextCursor).toBe(rows[19].id);
  });
});
