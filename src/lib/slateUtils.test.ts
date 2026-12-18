import { describe, expect, it } from "vitest";
import type { Descendant } from "slate";
import { isSlateContentEmpty } from "./slateUtils";

const para = (text: string): Descendant[] => [
  { type: "paragraph", children: [{ text }] } as Descendant,
];

describe("isSlateContentEmpty", () => {
  it("is empty for a fresh editor (single empty paragraph)", () => {
    expect(isSlateContentEmpty(para(""))).toBe(true);
  });

  it("is empty for whitespace-only content", () => {
    expect(isSlateContentEmpty(para("   \n  "))).toBe(true);
  });

  it("is not empty when the note has text", () => {
    expect(isSlateContentEmpty(para("Remember this"))).toBe(false);
  });

  it("handles null/undefined", () => {
    expect(isSlateContentEmpty(null)).toBe(true);
    expect(isSlateContentEmpty(undefined)).toBe(true);
  });
});
