import { describe, expect, it, vi, beforeEach } from "vitest";

const authMock = vi.hoisted(() => vi.fn());
const favoriteCreate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/prisma", () => ({
  prisma: { favorite: { create: favoriteCreate } },
}));

import { POST } from "./route";

function req(body: unknown): Request {
  return new Request("http://localhost/api/favorites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const valid = {
  book: "John",
  chapter: 3,
  verseNumber: 16,
  verseText: "For God so loved",
};

describe("POST /api/favorites", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    favoriteCreate.mockResolvedValue({ id: "f1", ...valid });
  });

  it("returns 401 without a session", async () => {
    authMock.mockResolvedValue(null);
    const res = await POST(req(valid) as never);
    expect(res.status).toBe(401);
  });

  // Phase 0 regression: malformed bodies must be 400, never 500.
  it.each<[unknown, string]>([
    [{}, "empty body"],
    [{ ...valid, chapter: "3" }, "string chapter"],
    [{ ...valid, chapter: 1.5 }, "fractional chapter"],
    [{ ...valid, chapter: null }, "null chapter (NaN guard)"],
    [{ ...valid, verseNumber: 0 }, "zero verse"],
    [{ ...valid, verseText: "" }, "empty verseText"],
    [{ ...valid, verseText: "x".repeat(2001) }, "oversize verseText"],
    ["not json{{{", "invalid JSON"],
  ])("returns 400 for %s (%s)", async (body) => {
    const res = await POST(req(body) as never);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(typeof json.error).toBe("string");
    expect(favoriteCreate).not.toHaveBeenCalled();
  });

  it("creates a favorite scoped to the session user", async () => {
    const res = await POST(req(valid) as never);
    expect(res.status).toBe(201);
    expect(favoriteCreate).toHaveBeenCalledWith({
      data: { userId: "user-1", ...valid },
    });
  });
});
