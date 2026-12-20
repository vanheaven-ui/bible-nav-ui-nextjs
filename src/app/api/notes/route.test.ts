import { describe, expect, it, vi, beforeEach } from "vitest";

const authMock = vi.hoisted(() => vi.fn());
const noteCreate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/prisma", () => ({
  prisma: { note: { create: noteCreate } },
}));

import { POST } from "./route";

function req(body: unknown): Request {
  return new Request("http://localhost/api/notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const slate = JSON.stringify([
  { type: "paragraph", children: [{ text: "note text" }] },
]);
const valid = { book: "John", chapter: 3, verse: 16, content: slate };

describe("POST /api/notes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    noteCreate.mockResolvedValue({ id: "n1", ...valid });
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
    [{ ...valid, verse: 0 }, "zero verse"],
    [{ ...valid, verse: 1.5 }, "fractional verse"],
    [{ ...valid, content: "plain text not slate" }, "non-Slate content"],
    [{ ...valid, content: "{}" }, "non-array Slate JSON"],
    ["not json{{{", "invalid JSON"],
  ])("returns 400 for %s (%s)", async (body) => {
    const res = await POST(req(body) as never);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(typeof json.error).toBe("string");
    expect(noteCreate).not.toHaveBeenCalled();
  });

  it("creates a note scoped to the session user", async () => {
    const res = await POST(req(valid) as never);
    expect(res.status).toBe(201);
    expect(noteCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: "user-1", book: "John" }),
    });
  });
});
