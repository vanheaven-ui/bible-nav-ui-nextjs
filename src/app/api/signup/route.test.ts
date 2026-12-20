import { describe, expect, it, vi, beforeEach } from "vitest";

const userFindUnique = vi.hoisted(() => vi.fn());
const userCreate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: userFindUnique, create: userCreate } },
}));

import { POST } from "./route";

let ipCounter = 0;
function req(body: unknown, ip?: string): Request {
  ipCounter += 1;
  return new Request("http://localhost/api/signup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip ?? `192.0.2.${ipCounter}`,
    },
    body: JSON.stringify(body),
  });
}

const valid = { email: "new@example.com", password: "password1" };

describe("POST /api/signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userFindUnique.mockResolvedValue(null);
    userCreate.mockResolvedValue({
      id: "u1",
      username: "newuser",
      email: "new@example.com",
    });
  });

  // Phase 0 regression: malformed bodies must be 400, never 500.
  it.each<[unknown, string]>([
    [{}, "empty body"],
    [{ email: "not-an-email", password: "password1" }, "bad email"],
    [{ email: "a@b.com", password: "short" }, "password under 8 chars"],
    [{ email: "a@b.com", password: "x".repeat(201) }, "oversize password"],
    [
      { email: "a@b.com", password: "password1", username: "u".repeat(51) },
      "oversize username",
    ],
    ["not json{{{", "invalid JSON"],
  ])("returns 400 for %s (%s)", async (body) => {
    const res = await POST(req(body));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(typeof json.error).toBe("string");
    expect(userCreate).not.toHaveBeenCalled();
  });

  it("rejects passwords without a letter and a number", async () => {
    const res = await POST(req({ email: "a@b.com", password: "abcdefgh" }));
    expect(res.status).toBe(400);
    expect(userCreate).not.toHaveBeenCalled();
  });

  it("returns 400 when the email is already registered", async () => {
    userFindUnique.mockResolvedValue({ id: "existing" });
    const res = await POST(req(valid));
    expect(res.status).toBe(400);
    expect(userCreate).not.toHaveBeenCalled();
  });

  it("creates the user with a hashed password", async () => {
    const res = await POST(req(valid));
    expect(res.status).toBe(201);
    const data = userCreate.mock.calls[0][0].data;
    expect(data.email).toBe("new@example.com");
    expect(data.password).not.toBe("password1");
    expect(data.password).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
  });

  it("rate limits repeated requests per IP", async () => {
    const ip = "203.0.113.9";
    let lastStatus = 0;
    for (let i = 0; i < 11; i++) {
      const res = await POST(req({}, ip)); // invalid body still consumes quota
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});
