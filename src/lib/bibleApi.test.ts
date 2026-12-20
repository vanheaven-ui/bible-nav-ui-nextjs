import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildChapterVerseHref,
  fetchBibleBooks,
  fetchBibleChapter,
  fetchBibleVerse,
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

  it("maps verses under a different translation key than requested", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          results: [
            {
              book_name: "John",
              verses: {
                web: { "3": { "16": { text: "For God so loved" } } },
              },
            },
          ],
        })
      )
    );

    // Default version is kjv; the payload only has "web" — mapper falls back
    // to the first available translation.
    const results = await searchBibleVerses("love");
    expect(results).toEqual([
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

  // Phase 0 regression: reference queries must hit the bible-api.com
  // reference endpoint — including multi-word book names — not keyword search.
  it.each(["John 3:16", "1 Corinthians 13:4", "Song of Solomon 2:1"])(
    "routes reference query %s to the reference endpoint",
    async (query) => {
      const fetchMock = vi.fn().mockResolvedValue(
        jsonResponse(200, {
          verses: [
            {
              book_name: "John",
              chapter: 3,
              verse: 16,
              text: "For God so loved",
            },
          ],
        })
      );
      vi.stubGlobal("fetch", fetchMock);

      const results = await searchBibleVerses(query);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const calledUrl = fetchMock.mock.calls[0][0] as string;
      expect(calledUrl).toContain("bible-api.com/");
      expect(calledUrl).not.toContain("biblesupersearch.com");
      expect(results).toEqual([
        { book: "John", chapter: 3, verse: 16, text: "For God so loved" },
      ]);
    }
  );

  it("throws on a non-2xx reference lookup", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(500, {}))
    );
    await expect(searchBibleVerses("John 3:16")).rejects.toThrow("HTTP 500");
  });

  it("falls back to bible-api.com when SuperSearch maps nothing", async () => {
    const fetchMock = vi
      .fn()
      // SuperSearch: 200 but no mappable verses.
      .mockResolvedValueOnce(jsonResponse(200, { results: [] }))
      // bible-api.com fallback.
      .mockResolvedValueOnce(
        jsonResponse(200, {
          verses: [
            { book_name: "John", chapter: 1, verse: 1, text: "In the beginning" },
          ],
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    const results = await searchBibleVerses("beginning");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0] as string).toContain("bible-api.com/");
    expect(results).toEqual([
      { book: "John", chapter: 1, verse: 1, text: "In the beginning" },
    ]);
  });

  it("returns [] when both keyword endpoints come back empty", async () => {
    // 200 with no mappable verses on both SuperSearch and the fallback.
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchBibleVerses("zzz")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("fetchBibleVerse", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps the first verse of the response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 200,
        json: async () => ({
          translation_name: "World English Bible",
          verses: [
            {
              book_name: "John",
              chapter: 3,
              verse: 16,
              text: "For God so loved",
            },
          ],
        }),
      })
    );

    await expect(fetchBibleVerse("John 3:16")).resolves.toEqual({
      text: "For God so loved",
      reference: "John 3:16",
      translation_name: "World English Bible",
    });
  });

  it("returns null on empty results and non-2xx responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ status: 200, json: async () => ({ verses: [] }) })
    );
    await expect(fetchBibleVerse("John 3:16")).resolves.toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ status: 500, json: async () => ({}) })
    );
    await expect(fetchBibleVerse("John 3:16")).resolves.toBeNull();
  });
});

describe("fetchBibleBooks", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps the SuperSearch books payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 200,
        json: async () => ({
          results: [
            {
              id: "GEN",
              name: "Genesis",
              shortname: "Gen",
              chapters: 50,
              chapter_verses: { "1": 31 },
            },
          ],
        }),
      })
    );

    await expect(fetchBibleBooks()).resolves.toEqual([
      {
        id: "GEN",
        name: "Genesis",
        shortname: "Gen",
        chapters: 50,
        chapter_verses: { "1": 31 },
      },
    ]);
  });

  it("returns [] on failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    await expect(fetchBibleBooks()).resolves.toEqual([]);
  });
});

describe("fetchBibleChapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps verses from the primary bible-api.com response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      json: async () => ({
        verses: [
          { book_name: "John", chapter: 3, verse: 16, text: "For God so loved" },
          { book_name: "John", chapter: 3, verse: 17, text: "next" },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchBibleChapter("John", 3)).resolves.toEqual({
      chapter: 3,
      verses: [
        { verse: 16, text: "For God so loved" },
        { verse: 17, text: "next" },
      ],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to SuperSearch when the primary returns no verses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ status: 200, json: async () => ({ verses: [] }) })
      .mockResolvedValueOnce({
        status: 200,
        json: async () => ({
          results: {
            verses: [
              { verse_id: "v1", verse: 1, text: "backup text", chapter_id: "c1" },
            ],
          },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchBibleChapter("John", 3)).resolves.toEqual({
      chapter: 3,
      verses: [{ verse: 1, text: "backup text" }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Fallback uses the static short name for the book.
    expect(fetchMock.mock.calls[1][0] as string).toContain("book_name=Joh");
  });

  it("returns an empty chapter when both APIs fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    await expect(fetchBibleChapter("John", 3)).resolves.toEqual({
      chapter: 3,
      verses: [],
    });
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
