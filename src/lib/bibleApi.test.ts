import { describe, expect, it } from "vitest";
import { isBibleReference, isOldTestamentBook } from "./bibleApi";

describe("isBibleReference", () => {
  it.each([
    "John 3:16",
    "Genesis 1",
    "1 Corinthians 13:4",
    "2 Timothy 3:16",
    "Song of Solomon 2:1",
    "Psalm 23",
    "Psalms 119:105",
    "Song of Songs 2:1",
    "Revelation 22:21",
  ])("detects reference: %s", (query) => {
    expect(isBibleReference(query)).toBe(true);
  });

  it.each([
    "hello world",
    "John",
    "3:16",
    "1 Corinthians",
    "love your neighbor",
    "John 3:16 extra",
  ])("rejects non-reference: %s", (query) => {
    expect(isBibleReference(query)).toBe(false);
  });
});

describe("isOldTestamentBook", () => {
  it.each(["Genesis", "Psalms", "Malachi", "Song of Solomon"])(
    "classifies OT book: %s",
    (name) => {
      expect(isOldTestamentBook(name)).toBe(true);
    }
  );

  it.each(["Matthew", "Revelation", "Jude", "unknown book"])(
    "classifies non-OT book: %s",
    (name) => {
      expect(isOldTestamentBook(name)).toBe(false);
    }
  );

  it("is case-insensitive and trims whitespace", () => {
    expect(isOldTestamentBook("  genesis ")).toBe(true);
    expect(isOldTestamentBook("MATTHEW")).toBe(false);
  });
});
