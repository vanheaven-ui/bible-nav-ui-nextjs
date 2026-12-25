import { afterEach, describe, expect, it, vi } from "vitest";
import { formatRelativeTime } from "./formatDate";

describe("formatRelativeTime", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function at(offsetMs: number) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
    return new Date(Date.now() - offsetMs).toISOString();
  }

  it.each([
    [5_000, "5s ago"],
    [90_000, "1m ago"],
    [3 * 3_600_000, "3h ago"],
    [4 * 86_400_000, "4d ago"],
    [60 * 86_400_000, "2mo ago"],
    [400 * 86_400_000, "1y ago"],
  ])("formats %d ms ago as %s", (ms, expected) => {
    expect(formatRelativeTime(at(ms))).toBe(expected);
  });

  it("accepts Date objects", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
    expect(formatRelativeTime(new Date("2026-06-15T11:00:00Z"))).toBe("1h ago");
  });
});
