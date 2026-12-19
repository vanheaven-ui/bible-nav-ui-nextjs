import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildChapterVerseHref,
  fetchVerseOfTheDayServer,
  isBibleReference,
  isOldTestamentBook,
  linkifyBibleReferences,
  parseBibleReference,
  searchBibleVerses,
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

describe("parseBibleReference", () => {
  it("parses simple references", () => {
    expect(parseBibleReference("John 3:16")).toEqual({
      book: "John",
      chapter: 3,
      verse: 16,
    });
    expect(parseBibleReference("Genesis 1")).toEqual({
      book: "Genesis",
      chapter: 1,
      verse: null,
    });
  });

  it("parses multi-word and numbered books", () => {
    expect(parseBibleReference("1 Corinthians 13:4")).toEqual({
      book: "1 Corinthians",
      chapter: 13,
      verse: 4,
    });
    expect(parseBibleReference("Song of Solomon 2:1")).toEqual({
      book: "Song of Solomon",
      chapter: 2,
      verse: 1,
    });
  });

  it("normalizes aliases and case", () => {
    expect(parseBibleReference("psalm 23:1")).toEqual({
      book: "Psalms",
      chapter: 23,
      verse: 1,
    });
    expect(parseBibleReference("song of songs 2:1")).toEqual({
      book: "Song of Solomon",
      chapter: 2,
      verse: 1,
    });
    expect(parseBibleReference("JOHN 3:16")).toEqual({
      book: "John",
      chapter: 3,
      verse: 16,
    });
  });

  it("returns null for out-of-range chapters and non-references", () => {
    expect(parseBibleReference("John 999:1")).toBeNull();
    expect(parseBibleReference("Genesis 51")).toBeNull();
    expect(parseBibleReference("Revelation 23")).toBeNull();
    expect(parseBibleReference("John 0:1")).toBeNull();
    expect(parseBibleReference("love")).toBeNull();
    expect(parseBibleReference("John 3:16 extra")).toBeNull();
  });
});

describe("searchBibleVerses", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const jsonResponse = (status: number, body: unknown) => ({
    status,
    json: async () => body,
  });

  it("queries the SuperSearch root with ?search= and maps nested results", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        results: [
          {
            book_name: "Genesis",
            verses: {
              kjv: {
                "22": {
                  "2": { text: "Take now thy son" },
                  "3": { text: "And Abraham rose up early" },
                },
              },
            },
          },
          {
            book_name: "John",
            verses: {
              kjv: { "3": { "16": { text: "For God so loved" } } },
            },
          },
        ],
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const results = await searchBibleVerses("love");

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe(
      "https://api.biblesupersearch.com/api?bible=kjv&search=love"
    );
    expect(results).toEqual([
      { book: "Genesis", chapter: 22, verse: 2, text: "Take now thy son" },
      {
        book: "Genesis",
        chapter: 22,
        verse: 3,
        text: "And Abraham rose up early",
      },
      { book: "John", chapter: 3, verse: 16, text: "For God so loved" },
    ]);
  });

  it("returns [] for a genuine empty result (400 + 'no results' error)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(400, {
          errors: ["Your search produced no results."],
          error_level: 4,
          results: [],
        })
      )
    );
    await expect(searchBibleVerses("xyzzyqqq")).resolves.toEqual([]);
  });

  it("throws on a non-2xx upstream response (error state + Retry)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(500, { errors: ["boom"] }))
    );
    await expect(searchBibleVerses("love")).rejects.toThrow("HTTP 500");
  });

  it("throws when the request itself fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down"))
    );
    await expect(searchBibleVerses("love")).rejects.toThrow(
      "Search request failed"
    );
  });
});

describe("buildChapterVerseHref", () => {
  it("builds chapter and verse deep-links with encoded book names", () => {
    expect(buildChapterVerseHref({ book: "John", chapter: 3 })).toBe(
      "/books/John/3"
    );
    expect(
      buildChapterVerseHref({ book: "John", chapter: 3, verse: 16 })
    ).toBe("/books/John/3#verse-16");
    expect(
      buildChapterVerseHref({ book: "Song of Solomon", chapter: 2, verse: 1 })
    ).toBe("/books/Song%20of%20Solomon/2#verse-1");
    expect(
      buildChapterVerseHref({ book: "1 Corinthians", chapter: 13, verse: 4 })
    ).toBe("/books/1%20Corinthians/13#verse-4");
  });
});

describe("linkifyBibleReferences", () => {
  it("wraps valid references in markdown deep-links", () => {
    expect(linkifyBibleReferences("See John 3:16 for details.")).toBe(
      "See [John 3:16](/books/John/3#verse-16) for details."
    );
  });

  it("handles multi-word and numbered books", () => {
    expect(linkifyBibleReferences("1 Corinthians 13:4 and Psalm 23:1")).toBe(
      "[1 Corinthians 13:4](/books/1%20Corinthians/13#verse-4) and [Psalm 23:1](/books/Psalms/23#verse-1)"
    );
  });

  it("leaves non-references and invalid chapters untouched", () => {
    expect(linkifyBibleReferences("John 99:1 and not a ref 3:16")).toBe(
      "John 99:1 and not a ref 3:16"
    );
  });
});
