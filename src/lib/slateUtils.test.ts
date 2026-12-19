import { describe, expect, it } from "vitest";
import type { Descendant } from "slate";
import { isSlateContentEmpty, noteContentToPlainText } from "./slateUtils";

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

describe("noteContentToPlainText", () => {
  it("extracts text from a JSON string of Slate nodes", () => {
    const raw = JSON.stringify(para("For God so loved"));
    expect(noteContentToPlainText(raw)).toBe("For God so loved");
  });

  it("accepts an already-parsed node array (Prisma Json)", () => {
    expect(noteContentToPlainText(para("hello world"))).toBe("hello world");
  });

  it("joins text across multiple blocks", () => {
    const nodes = [
      { type: "paragraph", children: [{ text: "line one" }] },
      { type: "paragraph", children: [{ text: "line two" }] },
    ] as Descendant[];
    expect(noteContentToPlainText(JSON.stringify(nodes))).toBe(
      "line one line two"
    );
  });

  it("returns the raw string when it is not JSON", () => {
    expect(noteContentToPlainText("plain note text")).toBe("plain note text");
  });

  it("returns empty string for empty or invalid content", () => {
    expect(noteContentToPlainText("")).toBe("");
    expect(noteContentToPlainText("[unclosed")).toBe("[unclosed");
    expect(noteContentToPlainText(null)).toBe("");
    expect(noteContentToPlainText({ foo: 1 })).toBe("");
    expect(noteContentToPlainText(JSON.stringify(para("")))).toBe("");
  });
});
