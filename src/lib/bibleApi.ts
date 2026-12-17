// bibleApi.ts
const VERSE_OF_THE_DAY_API_URL =
  "https://beta.ourmanna.com/api/v1/get?format=json&order=daily";
const BIBLE_API_BASE_URL = "https://bible-api.com/";
const BIBLE_SUPERSEARCH_API_BASE_URL = "https://api.biblesupersearch.com/api/";

const API_TIMEOUT_MS = 8000;
const BIBLE_API_CACHE_TTL_S = 12 * 60 * 60; // 12 hours in seconds

// ---------- Interfaces ----------
export interface VerseOfTheDay {
  verse: { details: VerseDetails };
}

export interface VerseDetails {
  text: string;
  reference: string;
  version: string;
}

export interface BibleVerse {
  text: string;
  reference: string;
  translation_name: string;
}

export interface Verse {
  verse_number: number;
  text: string;
}

export interface FavoriteVerse {
  id: number | string;
  book: string;
  chapter: number;
  verse_number: number;
  verse_text: string;
}

export interface SuperSearchBibleBook {
  id: number | string;
  name: string;
  shortname: string;
  chapters: number;
  chapter_verses: Record<string, number>;
}

export interface ChapterVerse {
  verse: number;
  text: string;
}

export interface BibleChapter {
  chapter: number;
  verses: ChapterVerse[];
}

export interface SearchResult {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

// ---------- API Response Interfaces ----------
interface BibleApiVerseResponse {
  verses: { book_name: string; chapter: number; verse: number; text: string }[];
  translation_name: string;
}

interface BibleApiSearchResponse {
  verses: { book_name: string; chapter: number; verse: number; text: string }[];
}

interface SuperSearchResponse {
  results: {
    book: string;
    chapter: number;
    verse: number;
    text: string;
  }[];
}

interface SuperSearchBooksApiResponse {
  results: {
    id: number | string;
    name: string;
    shortname: string;
    chapters: number;
    chapter_verses: Record<string, number>;
  }[];
}

interface SuperSearchChapterApiResponse {
  results: {
    verses: {
      verse_id: string;
      verse: number;
      text: string;
      chapter_id: string;
    }[];
  };
}

// ---------- Fetch Helper with Next.js cache + timeout ----------
async function fetchJson<T>(
  url: string,
  revalidate = BIBLE_API_CACHE_TTL_S,
  signal?: AbortSignal
): Promise<T | null> {
  const timeout = AbortSignal.timeout(API_TIMEOUT_MS);
  const combined = signal
    ? AbortSignal.any([signal, timeout])
    : timeout;

  try {
    const response = await fetch(url, {
      signal: combined,
      next: { revalidate },
    });
    if (!response.ok)
      throw new Error(`Fetch failed: ${response.status} ${response.statusText}`);
    return (await response.json()) as T;
  } catch (error) {
    // Caller-initiated aborts (unmount/refresh) are expected — stay quiet.
    if (signal?.aborted) return null;
    console.error("Fetch error:", error);
    return null;
  }
}

// ---------- Canonical book order (matches Bible SuperSearch API names) ----------
export const BOOK_ORDER = [
  "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua",
  "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings",
  "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job",
  "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon", "Isaiah",
  "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
  "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai",
  "Zechariah", "Malachi",
  "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians",
  "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians",
  "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus",
  "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John",
  "3 John", "Jude", "Revelation",
] as const;

// Chapter counts per book (canonical, matches Bible SuperSearch API).
// Static so sitemap/metadata never need network calls at build time.
export const BOOK_CHAPTERS: Record<string, number> = {
  Genesis: 50, Exodus: 40, Leviticus: 27, Numbers: 36, Deuteronomy: 34,
  Joshua: 24, Judges: 21, Ruth: 4, "1 Samuel": 31, "2 Samuel": 24,
  "1 Kings": 22, "2 Kings": 25, "1 Chronicles": 29, "2 Chronicles": 36,
  Ezra: 10, Nehemiah: 13, Esther: 10, Job: 42, Psalms: 150,
  Proverbs: 31, Ecclesiastes: 12, "Song of Solomon": 8, Isaiah: 66,
  Jeremiah: 52, Lamentations: 5, Ezekiel: 48, Daniel: 12, Hosea: 14,
  Joel: 3, Amos: 9, Obadiah: 1, Jonah: 4, Micah: 7, Nahum: 3,
  Habakkuk: 3, Zephaniah: 3, Haggai: 2, Zechariah: 14, Malachi: 4,
  Matthew: 28, Mark: 16, Luke: 24, John: 21, Acts: 28, Romans: 16,
  "1 Corinthians": 16, "2 Corinthians": 13, Galatians: 6, Ephesians: 6,
  Philippians: 4, Colossians: 4, "1 Thessalonians": 5,
  "2 Thessalonians": 3, "1 Timothy": 6, "2 Timothy": 4, Titus: 3,
  Philemon: 1, Hebrews: 13, James: 5, "1 Peter": 5, "2 Peter": 3,
  "1 John": 5, "2 John": 1, "3 John": 1, Jude: 1, Revelation: 22,
};

const BOOK_INDEX = new Map(BOOK_ORDER.map((name, i) => [name.toLowerCase(), i]));

export function isOldTestamentBook(name: string): boolean {
  const idx = BOOK_INDEX.get(name.trim().toLowerCase());
  // Unknown names sort to the New Testament side rather than relying on API ids.
  return idx !== undefined && idx < 39;
}

// ---------- Reference detection ----------
// Matches "<book name> <chapter>[:<verse>]" for every canonical book, plus a
// few common aliases. Multi-word books ("1 Corinthians", "Song of Solomon")
// are handled because the alternation contains the full names.
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BOOK_ALIASES = ["Psalm", "Psalms", "Song of Songs"];
// Aliases that bible-api.com won't resolve on its own → canonical name.
const REFERENCE_ALIASES: Record<string, string> = {
  psalm: "Psalms",
  "song of songs": "Song of Solomon",
};
const REFERENCE_PATTERN = new RegExp(
  `^(?:${[...BOOK_ORDER, ...BOOK_ALIASES].map(escapeRe).join("|")})\\s+\\d+(?::\\d+)?$`,
  "i"
);

export function isBibleReference(query: string): boolean {
  return REFERENCE_PATTERN.test(query.trim());
}

// ---------- Static Book Short Names ----------
const bookShortNames: Record<string, string> = {
  Genesis: "Gen",
  Exodus: "Exo",
  Leviticus: "Lev",
  Numbers: "Num",
  Deuteronomy: "Deu",
  Joshua: "Jos",
  Judges: "Jdg",
  Ruth: "Rth",
  "1 Samuel": "1Sa",
  "2 Samuel": "2Sa",
  "1 Kings": "1Ki",
  "2 Kings": "2Ki",
  "1 Chronicles": "1Ch",
  "2 Chronicles": "2Ch",
  Ezra: "Ezr",
  Nehemiah: "Neh",
  Esther: "Est",
  Job: "Job",
  Psalms: "Psa",
  Proverbs: "Pro",
  Ecclesiastes: "Ecc",
  "Song of Solomon": "SoS",
  Isaiah: "Isa",
  Jeremiah: "Jer",
  Lamentations: "Lam",
  Ezekiel: "Eze",
  Daniel: "Dan",
  Hosea: "Hos",
  Joel: "Joe",
  Amos: "Amo",
  Obadiah: "Oba",
  Jonah: "Jon",
  Micah: "Mic",
  Nahum: "Nah",
  Habakkuk: "Hab",
  Zephaniah: "Zep",
  Haggai: "Hag",
  Zechariah: "Zec",
  Malachi: "Mal",
  Matthew: "Mat",
  Mark: "Mar",
  Luke: "Luk",
  John: "Joh",
  Acts: "Act",
  Romans: "Rom",
  "1 Corinthians": "1Co",
  "2 Corinthians": "2Co",
  Galatians: "Gal",
  Ephesians: "Eph",
  Philippians: "Php",
  Colossians: "Col",
  "1 Thessalonians": "1Th",
  "2 Thessalonians": "2Th",
  "1 Timothy": "1Ti",
  "2 Timothy": "2Ti",
  Titus: "Tit",
  Philemon: "Phm",
  Hebrews: "Heb",
  James: "Jam",
  "1 Peter": "1Pe",
  "2 Peter": "2Pe",
  "1 John": "1Jo",
  "2 John": "2Jo",
  "3 John": "3Jo",
  Jude: "Jud",
  Revelation: "Rev",
};

// ---------- API Functions ----------

// Verse of the Day
export async function fetchVerseOfTheDay(
  signal?: AbortSignal
): Promise<VerseOfTheDay | null> {
  // Revalidate once per day (86400s)
  return fetchJson<VerseOfTheDay>(VERSE_OF_THE_DAY_API_URL, 86400, signal);
}

// Fetch Bible Verse by reference
export async function fetchBibleVerse(
  reference: string,
  version = "web"
): Promise<BibleVerse | null> {
  const data = await fetchJson<BibleApiVerseResponse>(
    `${BIBLE_API_BASE_URL}${encodeURIComponent(reference)}?translation=${version}`
  );
  if (!data?.verses?.length) return null;

  const v = data.verses[0];
  return {
    text: v.text,
    reference: `${v.book_name} ${v.chapter}:${v.verse}`,
    translation_name: data.translation_name,
  };
}

// Fetch All Books
export async function fetchBibleBooks(
  language = "en"
): Promise<SuperSearchBibleBook[]> {
  const data = await fetchJson<SuperSearchBooksApiResponse>(
    `${BIBLE_SUPERSEARCH_API_BASE_URL}books?language=${language}`
  );
  return (
    data?.results?.map((b) => ({
      id: b.id,
      name: b.name,
      shortname: b.shortname,
      chapters: b.chapters,
      chapter_verses: b.chapter_verses,
    })) ?? []
  );
}

export async function fetchBibleChapter(
  book: string,
  chapter: number,
  version = "web"
): Promise<BibleChapter> {
  const encodedBook = encodeURIComponent(book);

  try {
    // Primary API call
    const primaryData = await fetchJson<BibleApiVerseResponse>(
      `${BIBLE_API_BASE_URL}${encodedBook}+${chapter}?translation=${version}`
    );

    if (primaryData?.verses?.length) {
      return {
        chapter,
        verses: primaryData.verses.map((v) => ({ verse: v.verse, text: v.text })),
      };
    }

    // Fallback to SuperSearch
    const shortBook = bookShortNames[book] || book;
    const backupData = await fetchJson<SuperSearchChapterApiResponse>(
      `${BIBLE_SUPERSEARCH_API_BASE_URL}verses?bible=${version}&book_name=${shortBook}&chapter=${chapter}`
    );

    if (backupData?.results?.verses?.length) {
      return {
        chapter,
        verses: backupData.results.verses.map((v) => ({ verse: v.verse, text: v.text })),
      };
    }
  } catch (err) {
    console.error("Error fetching chapter from API:", err);
  }

  return {
    chapter,
    verses: [],
  };
}

// Enhanced Keyword + Reference Search
export async function searchBibleVerses(
  query: string,
  version = "kjv"
): Promise<SearchResult[]> {
  const trimmed = query.trim();

  // Detect reference (e.g., "John 3:16", "1 Corinthians 13:4", "Psalm 23")
  const isReference = isBibleReference(trimmed);

  if (isReference) {
    const reference = REFERENCE_ALIASES[trimmed.toLowerCase()] ?? trimmed;
    const data = await fetchJson<BibleApiSearchResponse>(
      `${BIBLE_API_BASE_URL}${encodeURIComponent(reference)}?translation=${version}`,
      0 // no cache for search results
    );
    return (
      data?.verses?.map((v) => ({
        book: v.book_name,
        chapter: v.chapter,
        verse: v.verse,
        text: v.text,
      })) ?? []
    );
  } else {
    const keywordUrl = `${BIBLE_SUPERSEARCH_API_BASE_URL}search?bible=${version}&query=${encodeURIComponent(
      trimmed
    )}`;
    const data = await fetchJson<SuperSearchResponse>(keywordUrl, 0);

    if (!data?.results?.length) {
      const fallback = await fetchJson<BibleApiSearchResponse>(
        `${BIBLE_API_BASE_URL}${encodeURIComponent(trimmed)}?translation=${version}`,
        0
      );
      return (
        fallback?.verses?.map((v) => ({
          book: v.book_name,
          chapter: v.chapter,
          verse: v.verse,
          text: v.text,
        })) ?? []
      );
    }

    return data.results.map((v) => ({
      book: v.book,
      chapter: v.chapter,
      verse: v.verse,
      text: v.text,
    }));
  }
}
