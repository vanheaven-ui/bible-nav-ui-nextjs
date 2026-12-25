import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clientIp, rateLimit } from "./rateLimit";

describe("rateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows up to the limit then rejects with Retry-After", () => {
    const key = "test:allow-then-reject";
    for (let i = 0; i < 10; i++) {
      expect(rateLimit(key, 10, 60_000).ok).toBe(true);
    }
    const denied = rateLimit(key, 10, 60_000);
    expect(denied.ok).toBe(false);
    expect(denied.retryAfterSeconds).toBeGreaterThan(0);
    expect(denied.retryAfterSeconds).toBeLessThanOrEqual(60);
  });

  it("resets after the window expires", () => {
    const key = "test:window-reset";
    for (let i = 0; i < 5; i++) rateLimit(key, 5, 1_000);
    expect(rateLimit(key, 5, 1_000).ok).toBe(false);

    vi.advanceTimersByTime(1_001);
    expect(rateLimit(key, 5, 1_000).ok).toBe(true);
  });

  it("tracks keys independently", () => {
    for (let i = 0; i < 3; i++) rateLimit("test:ip-a", 3, 60_000);
    expect(rateLimit("test:ip-a", 3, 60_000).ok).toBe(false);
    expect(rateLimit("test:ip-b", 3, 60_000).ok).toBe(true);
  });

  it("sweeps expired buckets so the map stays bounded", () => {
    rateLimit("test:sweep", 1, 1_000);
    vi.advanceTimersByTime(6 * 60_000); // past SWEEP_INTERVAL_MS
    // A fresh key triggers the sweep; expired buckets are dropped.
    rateLimit("test:sweep-2", 1, 60_000);
    // The old bucket is gone — the key is allowed again even though its
    // original window never got a new request.
    expect(rateLimit("test:sweep", 1, 60_000).ok).toBe(true);
  });
});

describe("clientIp", () => {
  function req(headers: Record<string, string>): Request {
    return new Request("http://localhost/api/test", { headers });
  }

  it("prefers x-vercel-forwarded-for", () => {
    expect(
      clientIp(
        req({
          "x-vercel-forwarded-for": "1.2.3.4, 5.6.7.8",
          "x-forwarded-for": "9.9.9.9",
        })
      )
    ).toBe("1.2.3.4");
  });

  it("falls back to x-forwarded-for then x-real-ip", () => {
    expect(clientIp(req({ "x-forwarded-for": " 8.8.8.8 , 1.1.1.1" }))).toBe(
      "8.8.8.8"
    );
    expect(clientIp(req({ "x-real-ip": "7.7.7.7" }))).toBe("7.7.7.7");
  });

  it("returns 'unknown' with no forwarding headers", () => {
    expect(clientIp(req({}))).toBe("unknown");
  });
});
