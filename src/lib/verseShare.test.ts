import { describe, expect, it } from "vitest";
import { buildVerseUrl, formatVerseShareText } from "./verseShare";

describe("formatVerseShareText", () => {
  it("formats '<text> — <Book> <ch>:<v>'", () => {
    expect(formatVerseShareText("For God so loved", "John", 3, 16)).toBe(
      "For God so loved — John 3:16"
    );
  });

  it("trims verse text whitespace", () => {
    expect(formatVerseShareText("  hello  ", "Genesis", 1, 1)).toBe(
      "hello — Genesis 1:1"
    );
  });

  it("handles multi-word books", () => {
    expect(
      formatVerseShareText("And now abide", "1 Corinthians", 13, 13)
    ).toBe("And now abide — 1 Corinthians 13:13");
  });
});

describe("buildVerseUrl", () => {
  it("builds an absolute canonical URL with #verse-N", () => {
    // No NEXT_PUBLIC_SITE_URL in tests → localhost fallback.
    expect(buildVerseUrl("John", 3, 16)).toBe(
      "http://localhost:3000/books/John/3#verse-16"
    );
  });

  it("encodes multi-word book names", () => {
    expect(buildVerseUrl("Song of Solomon", 2, 1)).toBe(
      "http://localhost:3000/books/Song%20of%20Solomon/2#verse-1"
    );
  });
});
