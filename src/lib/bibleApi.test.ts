import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchVerseOfTheDayServer,
  isBibleReference,
  isOldTestamentBook,
  VERSE_OF_DAY_FALLBACK,
  verseOfDayFallback,
} from "./bibleApi";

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

describe("verseOfDayFallback", () => {
  it("is deterministic for the same date", () => {
    const date = new Date(2026, 5, 15);
    expect(verseOfDayFallback(date)).toEqual(verseOfDayFallback(date));
  });

  it("cycles through the fallback list by day of year", () => {
    const jan1 = verseOfDayFallback(new Date(2026, 0, 1));
    const nextDay = verseOfDayFallback(new Date(2026, 0, 2));
    const wrapped = verseOfDayFallback(
      new Date(2026, 0, 1 + VERSE_OF_DAY_FALLBACK.length)
    );
    expect(jan1).not.toEqual(nextDay);
    expect(wrapped).toEqual(jan1);
  });

  it("always returns a verse from the fallback list", () => {
    for (let m = 0; m < 12; m++) {
      const v = verseOfDayFallback(new Date(2026, m, 15));
      expect(VERSE_OF_DAY_FALLBACK).toContainEqual(v);
      expect(v.text.length).toBeGreaterThan(0);
      expect(v.reference.length).toBeGreaterThan(0);
    }
  });
});

describe("fetchVerseOfTheDayServer", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("falls back to the static list when the API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down"))
    );
    const verse = await fetchVerseOfTheDayServer();
    expect(VERSE_OF_DAY_FALLBACK).toContainEqual(verse);
  });

  it("falls back when the API returns an empty payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      })
    );
    const verse = await fetchVerseOfTheDayServer();
    expect(VERSE_OF_DAY_FALLBACK).toContainEqual(verse);
  });

  it("returns the API verse on success", async () => {
    const details = { text: "For God so loved", reference: "John 3:16", version: "web" };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ verse: { details } }),
      })
    );
    const verse = await fetchVerseOfTheDayServer();
    expect(verse).toEqual(details);
  });
});
