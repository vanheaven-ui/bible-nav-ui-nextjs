// bibleApi.ts
import { verseCountFor } from "./bookVerses";

const VERSE_OF_THE_DAY_API_URL =
  "https://beta.ourmanna.com/api/v1/get?format=json&order=daily";
const BIBLE_API_BASE_URL = "https://bible-api.com/";
const BIBLE_SUPERSEARCH_API_BASE_URL = "https://api.biblesupersearch.com/api/";
// The query endpoint is the API root itself (no /search path) — see
// https://api.biblesupersearch.com/documentation
const BIBLE_SUPERSEARCH_QUERY_URL = BIBLE_SUPERSEARCH_API_BASE_URL.replace(
  /\/$/,
  ""
);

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

// Bible SuperSearch nests verse text by translation → chapter → verse.
interface SuperSearchResponse {
  errors?: string[];
  results?: {
    book_name: string;
    verses?: Record<
      string,
      Record<string, Record<string, { text?: string }>>
    >;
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
// Returns the HTTP status plus parsed body even for non-2xx responses, so
// callers can distinguish "upstream failed" from "genuinely empty". Returns
// null only on network error, timeout, or caller abort.
async function fetchJsonOutcome<T>(
  url: string,
  revalidate = BIBLE_API_CACHE_TTL_S,
  signal?: AbortSignal,
  timeoutMs = API_TIMEOUT_MS
): Promise<{ status: number; data: T | null } | null> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal
    ? AbortSignal.any([signal, timeout])
    : timeout;

  try {
    const response = await fetch(url, {
      signal: combined,
      next: { revalidate },
    });
    let data: T | null = null;
    try {
      data = (await response.json()) as T;
    } catch {
      // Non-JSON error body — status alone is enough for callers.
    }
    return { status: response.status, data };
  } catch (error) {
    // Caller-initiated aborts (unmount/refresh) are expected — stay quiet.
    if (signal?.aborted) return null;
    console.error("Fetch error:", error);
    return null;
  }
}

async function fetchJson<T>(
  url: string,
  revalidate = BIBLE_API_CACHE_TTL_S,
  signal?: AbortSignal,
  timeoutMs = API_TIMEOUT_MS
): Promise<T | null> {
  const outcome = await fetchJsonOutcome<T>(url, revalidate, signal, timeoutMs);
  if (!outcome) return null;
  if (outcome.status < 200 || outcome.status >= 300) {
    console.error("Fetch error:", `HTTP ${outcome.status}`);
    return null;
  }
  return outcome.data;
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
// Matches "<book name> <chapter>[:<verse>]" for every canonical book, common
// aliases and common abbreviations ("Jn 3:16", "Ps 23", "1 Cor 13:4").
// Multi-word books ("1 Corinthians", "Song of Solomon") are handled because
// the alternation contains the full names; keys are sorted longest-first so
// "Song of Solomon" wins over "Song".
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Common English abbreviations → canonical BOOK_ORDER name. Keys are
// lowercase; lookup strips periods so "1 Cor." works too.
export const BOOK_ABBREVIATIONS: Record<string, string> = {
  // Old Testament
  gen: "Genesis", exo: "Exodus", exod: "Exodus", lev: "Leviticus",
  num: "Numbers", deut: "Deuteronomy", jos: "Joshua", josh: "Joshua",
  jdg: "Judges", judg: "Judges", rut: "Ruth",
  "1sam": "1 Samuel", "1sa": "1 Samuel", "2sam": "2 Samuel", "2sa": "2 Samuel",
  "1kgs": "1 Kings", "1ki": "1 Kings", "1kin": "1 Kings",
  "2kgs": "2 Kings", "2ki": "2 Kings", "2kin": "2 Kings",
  "1chr": "1 Chronicles", "1ch": "1 Chronicles",
  "2chr": "2 Chronicles", "2ch": "2 Chronicles",
  ezr: "Ezra", neh: "Nehemiah", est: "Esther", job: "Job",
  ps: "Psalms", psa: "Psalms", pss: "Psalms",
  prov: "Proverbs", pro: "Proverbs", ecc: "Ecclesiastes",
  eccl: "Ecclesiastes", "song.sol": "Song of Solomon", sos: "Song of Solomon",
  isa: "Isaiah", jer: "Jeremiah", lam: "Lamentations", ezek: "Ezekiel",
  ezk: "Ezekiel", dan: "Daniel", hos: "Hosea", joel: "Joel",
  amos: "Amos", obad: "Obadiah", jonah: "Jonah", mic: "Micah", nah: "Nahum",
  hab: "Habakkuk", zeph: "Zephaniah", hag: "Haggai", zech: "Zechariah",
  mal: "Malachi",
  // New Testament
  matt: "Matthew", mt: "Matthew", mat: "Matthew",
  mark: "Mark", mk: "Mark", mrk: "Mark",
  luke: "Luke", lk: "Luke", luk: "Luke",
  john: "John", jn: "John", joh: "John", jhn: "John",
  acts: "Acts", act: "Acts", rom: "Romans",
  "1cor": "1 Corinthians", "1co": "1 Corinthians",
  "2cor": "2 Corinthians", "2co": "2 Corinthians",
  gal: "Galatians", eph: "Ephesians", phil: "Philippians", col: "Colossians",
  "1thess": "1 Thessalonians", "1th": "1 Thessalonians",
  "1ts": "1 Thessalonians", "2thess": "2 Thessalonians", "2th": "2 Thessalonians",
  "2ts": "2 Thessalonians", "1tim": "1 Timothy", "1ti": "1 Timothy",
  "1tm": "1 Timothy", "2tim": "2 Timothy", "2ti": "2 Timothy",
  "2tm": "2 Timothy", titus: "Titus", tit: "Titus", phlm: "Philemon",
  phm: "Philemon", heb: "Hebrews", jas: "James",
  "1pet": "1 Peter", "1pe": "1 Peter", "1pt": "1 Peter",
  "2pet": "2 Peter", "2pe": "2 Peter", "2pt": "2 Peter",
  "1john": "1 John", "1jn": "1 John", "1jo": "1 John", "1j": "1 John",
  "2john": "2 John", "2jn": "2 John", "2jo": "2 John", "2j": "2 John",
  "3john": "3 John", "3jn": "3 John", "3jo": "3 John", "3j": "3 John",
  jude: "Jude", jud: "Jude", rev: "Revelation", re: "Revelation",
};

// Extra aliases beyond BOOK_ABBREVIATIONS (kept for back-compat naming).
const BOOK_NAME_ALIASES = ["Psalm", "Psalms", "Song of Songs"];
// Aliases that bible-api.com won't resolve on its own → canonical name.
const REFERENCE_ALIASES: Record<string, string> = {
  psalm: "Psalms",
  "song of songs": "Song of Solomon",
};

// Unified lookup: every accepted book spelling (lowercase, no trailing
// period) → canonical BOOK_ORDER name.
const BOOK_NAME_LOOKUP = new Map<string, string>();
for (const name of BOOK_ORDER) BOOK_NAME_LOOKUP.set(name.toLowerCase(), name);
for (const alias of BOOK_NAME_ALIASES) {
  const canonical = REFERENCE_ALIASES[alias.toLowerCase()];
  BOOK_NAME_LOOKUP.set(alias.toLowerCase(), canonical ?? alias);
}
for (const [abbr, canonical] of Object.entries(BOOK_ABBREVIATIONS)) {
  // Keys go through the same normalization as user input ("Song.sol" →
  // "songsol") so lookups are consistent.
  BOOK_NAME_LOOKUP.set(normalizeBookKey(abbr), canonical);
}

// Longest-first so multi-word names win over their prefixes.
const BOOK_LOOKUP_KEYS = [...BOOK_NAME_LOOKUP.keys()].sort(
  (a, b) => b.length - a.length
);

// "<book> <chapter>[:<verse>]" shape — used to decide reference vs keyword.
const SHAPED_REFERENCE_PATTERN = new RegExp(
  `^(?:${BOOK_LOOKUP_KEYS.map(escapeRe).join("|")})\\s+\\d+(?::\\d+)?$`,
  "i"
);
// Lenient parse: captures the book text so we can explain *why* it failed.
const LOOSE_REFERENCE_PATTERN = /^(.+?)\s+(\d+)(?::(\d+))?$/;

export function isBibleReference(query: string): boolean {
  return SHAPED_REFERENCE_PATTERN.test(query.trim());
}

// ---------- Reference parsing (for "Go to reference" search result) ----------

export interface ParsedReference {
  book: string; // canonical BOOK_ORDER name
  chapter: number;
  verse: number | null;
}

// Normalizes user-typed book text for lookup: lowercase, drop periods,
// collapse spaces ("1 Cor." → "1 cor"). Space-stripped fallback in
// lookupBook covers number-prefixed abbreviations ("1 Cor" → "1cor").
function normalizeBookKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
}

function lookupBook(raw: string): string | undefined {
  const key = normalizeBookKey(raw);
  return (
    BOOK_NAME_LOOKUP.get(key) ??
    BOOK_NAME_LOOKUP.get(key.replace(/\s+/g, ""))
  );
}

// Parses "<book> <chapter>[:<verse>]" into canonical book/chapter/verse.
// Accepts canonical names, aliases and abbreviations; verse bounds are
// checked against the real per-chapter counts (BOOK_VERSE_COUNTS).
// Returns null for non-references and for out-of-range chapters/verses.
export function parseBibleReference(query: string): ParsedReference | null {
  const analysis = analyzeReference(query);
  return analysis.status === "ok" ? analysis.ref : null;
}

// Why a reference-shaped query failed — powers the explanatory messages.
export type ReferenceAnalysis =
  | { status: "ok"; ref: ParsedReference }
  | { status: "not-reference" }
  | {
      status: "unknown-book";
      bookText: string;
      suggestion: string | null;
    }
  | {
      status: "bad-chapter";
      book: string;
      chapter: number;
      maxChapter: number;
    }
  | {
      status: "bad-verse";
      book: string;
      chapter: number;
      verse: number;
      maxVerse: number | null;
    };

// Damerau-Levenshtein distance (adjacent transpositions count as 1) —
// catches "Mathew"→"Matthew" and "Genisis"→"Genesis" style typos.
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [
    i,
    ...Array<number>(n).fill(0),
  ]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

// Closest canonical book name for a misspelled/unknown book text.
// Returns null when nothing is close enough to be a confident suggestion.
export function suggestBookName(raw: string): string | null {
  const key = normalizeBookKey(raw);
  if (!key) return null;
  let best: string | null = null;
  let bestDist = Infinity;
  for (const canonical of BOOK_ORDER) {
    const dist = editDistance(key, canonical.toLowerCase());
    // Tighter threshold for short inputs ("jn" shouldn't suggest "John").
    const maxDist = key.length <= 3 ? 0 : key.length <= 6 ? 1 : 2;
    if (dist <= maxDist && dist < bestDist) {
      bestDist = dist;
      best = canonical;
    }
  }
  return best;
}

// Analyzes "<book> <chapter>[:<verse>]" queries: valid references, plain
// keywords, or reference-shaped input with an explanation of what is wrong.
export function analyzeReference(query: string): ReferenceAnalysis {
  const trimmed = query.trim();
  const match = LOOSE_REFERENCE_PATTERN.exec(trimmed);
  if (!match) return { status: "not-reference" };

  const [, rawBook, rawChapter, rawVerse] = match;
  const book = lookupBook(rawBook);
  if (!book) {
    return {
      status: "unknown-book",
      bookText: rawBook,
      suggestion: suggestBookName(rawBook),
    };
  }

  const chapter = Number(rawChapter);
  const maxChapter = BOOK_CHAPTERS[book];
  if (!maxChapter || chapter < 1 || chapter > maxChapter) {
    return { status: "bad-chapter", book, chapter, maxChapter: maxChapter ?? 0 };
  }

  let verse: number | null = null;
  if (rawVerse !== undefined) {
    verse = Number(rawVerse);
    const maxVerse = verseCountFor(book, chapter);
    if (verse < 1 || (maxVerse !== null && verse > maxVerse)) {
      return { status: "bad-verse", book, chapter, verse, maxVerse };
    }
    if (maxVerse === null && verse > 200) {
      return { status: "bad-verse", book, chapter, verse, maxVerse: null };
    }
  }

  return { status: "ok", ref: { book, chapter, verse } };
}

// What a search/jump field should do with the query.
export type ScriptureQueryResolution =
  | { type: "reference"; ref: ParsedReference; href: string; label: string }
  | { type: "invalid"; message: string; suggestion: string | null }
  | { type: "keyword" };

// Single decision point shared by the navbar quick-jump and /search:
// references (all 66 books + abbreviations) deep-link to the chapter,
// invalid references explain themselves, everything else is a keyword search.
export function resolveScriptureQuery(query: string): ScriptureQueryResolution {
  const trimmed = query.trim();
  if (!trimmed) return { type: "keyword" };

  const analysis = analyzeReference(trimmed);
  switch (analysis.status) {
    case "ok": {
      const { ref } = analysis;
      return {
        type: "reference",
        ref,
        href: buildChapterVerseHref(ref),
        label: `${ref.book} ${ref.chapter}${ref.verse ? `:${ref.verse}` : ""}`,
      };
    }
    case "unknown-book": {
      // No confident suggestion → treat as keyword search, not an error.
      if (!analysis.suggestion) return { type: "keyword" };
      return {
        type: "invalid",
        message: `We couldn't find a book called "${analysis.bookText}". Did you mean ${analysis.suggestion}?`,
        suggestion: analysis.suggestion,
      };
    }
    case "bad-chapter":
      return {
        type: "invalid",
        message: `${analysis.book} has ${analysis.maxChapter} chapter${
          analysis.maxChapter === 1 ? "" : "s"
        } — there is no chapter ${analysis.chapter}.`,
        suggestion: null,
      };
    case "bad-verse":
      return {
        type: "invalid",
        message: analysis.maxVerse
          ? `${analysis.book} ${analysis.chapter} has ${analysis.maxVerse} verse${
              analysis.maxVerse === 1 ? "" : "s"
            } — there is no verse ${analysis.verse}.`
          : `${analysis.book} ${analysis.chapter} has no verse ${analysis.verse}.`,
        suggestion: null,
      };
    default:
      return { type: "keyword" };
  }
}

// Builds the chapter deep-link used across the app. Verse targets use the
// #verse-N hash (supported by the chapter page alongside ?verse=N).
export function buildChapterVerseHref(ref: {
  book: string;
  chapter: number;
  verse?: number | null;
}): string {
  const base = `/books/${encodeURIComponent(ref.book)}/${ref.chapter}`;
  return ref.verse ? `${base}#verse-${ref.verse}` : base;
}

// Wraps "Book Chapter:Verse" mentions (canonical books + aliases only) in
// markdown links to the app's chapter deep-links. Anything that doesn't
// parse as a real reference is left as plain text.
const LINKIFY_PATTERN = new RegExp(
  `\\b(?:${BOOK_LOOKUP_KEYS.map(escapeRe).join("|")})\\s+\\d+:\\d+\\b`,
  "gi"
);

export function linkifyBibleReferences(text: string): string {
  return text.replace(LINKIFY_PATTERN, (match) => {
    const ref = parseBibleReference(match);
    if (!ref?.verse) return match;
    return `[${match}](${buildChapterVerseHref(ref)})`;
  });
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
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<VerseOfTheDay | null> {
  // Revalidate once per day (86400s)
  return fetchJson<VerseOfTheDay>(
    VERSE_OF_THE_DAY_API_URL,
    86400,
    signal,
    timeoutMs
  );
}

// ---------- Verse-of-day fallback ----------
// The upstream API is occasionally slow/unreachable; the homepage must never
// show an error on first load, so the server falls back to this static list
// (public-domain KJV text), picked deterministically by day of year.
export const VERSE_OF_DAY_FALLBACK: VerseDetails[] = [
  { text: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.", reference: "John 3:16", version: "KJV" },
  { text: "The LORD is my shepherd; I shall not want.", reference: "Psalm 23:1", version: "KJV" },
  { text: "Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.", reference: "Proverbs 3:5-6", version: "KJV" },
  { text: "For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.", reference: "Jeremiah 29:11", version: "KJV" },
  { text: "I can do all things through Christ which strengtheneth me.", reference: "Philippians 4:13", version: "KJV" },
  { text: "And we know that all things work together for good to them that love God, to them who are the called according to his purpose.", reference: "Romans 8:28", version: "KJV" },
  { text: "Thy word is a lamp unto my feet, and a light unto my path.", reference: "Psalm 119:105", version: "KJV" },
  { text: "But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.", reference: "Isaiah 40:31", version: "KJV" },
  { text: "Come unto me, all ye that labour and are heavy laden, and I will give you rest.", reference: "Matthew 11:28", version: "KJV" },
  { text: "God is our refuge and strength, a very present help in trouble.", reference: "Psalm 46:1", version: "KJV" },
  { text: "Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid.", reference: "John 14:27", version: "KJV" },
  { text: "And be not conformed to this world: but be ye transformed by the renewing of your mind, that ye may prove what is that good, and acceptable, and perfect, will of God.", reference: "Romans 12:2", version: "KJV" },
  { text: "But the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith, Meekness, temperance: against such there is no law.", reference: "Galatians 5:22-23", version: "KJV" },
  { text: "For by grace are ye saved through faith; and that not of yourselves: it is the gift of God: Not of works, lest any man should boast.", reference: "Ephesians 2:8-9", version: "KJV" },
  { text: "Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up.", reference: "1 Corinthians 13:4", version: "KJV" },
  { text: "The LORD is nigh unto them that are of a broken heart; and saveth such as be of a contrite spirit.", reference: "Psalm 34:18", version: "KJV" },
  { text: "The name of the LORD is a strong tower: the righteous runneth into it, and is safe.", reference: "Proverbs 18:10", version: "KJV" },
  { text: "Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.", reference: "Joshua 1:9", version: "KJV" },
  { text: "I will lift up mine eyes unto the hills, from whence cometh my help. My help cometh from the LORD, which made heaven and earth.", reference: "Psalm 121:1-2", version: "KJV" },
  { text: "Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.", reference: "Isaiah 41:10", version: "KJV" },
  { text: "Let your light so shine before men, that they may see your good works, and glorify your Father which is in heaven.", reference: "Matthew 5:16", version: "KJV" },
  { text: "But as many as received him, to them gave he power to become the sons of God, even to them that believe on his name.", reference: "John 1:12", version: "KJV" },
  { text: "Now the God of hope fill you with all joy and peace in believing, that ye may abound in hope, through the power of the Holy Ghost.", reference: "Romans 15:13", version: "KJV" },
  { text: "The LORD is my light and my salvation; whom shall I fear? the LORD is the strength of my life; of whom shall I be afraid?", reference: "Psalm 27:1", version: "KJV" },
  { text: "For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.", reference: "2 Timothy 1:7", version: "KJV" },
  { text: "What time I am afraid, I will trust in thee.", reference: "Psalm 56:3", version: "KJV" },
  { text: "But he was wounded for our transgressions, he was bruised for our iniquities: the chastisement of our peace was upon him; and with his stripes we are healed.", reference: "Isaiah 53:5", version: "KJV" },
  { text: "Now faith is the substance of things hoped for, the evidence of things not seen.", reference: "Hebrews 11:1", version: "KJV" },
  { text: "He that dwelleth in the secret place of the most High shall abide under the shadow of the Almighty.", reference: "Psalm 91:1", version: "KJV" },
  { text: "And God shall wipe away all tears from their eyes; and there shall be no more death, neither sorrow, nor crying, neither shall there be any more pain: for the former things are passed away.", reference: "Revelation 21:4", version: "KJV" },
];

// Deterministic pick: same day of year always yields the same fallback verse.
export function verseOfDayFallback(date: Date = new Date()): VerseDetails {
  const yearStart = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor(
    (date.getTime() - yearStart.getTime()) / 86_400_000
  );
  return VERSE_OF_DAY_FALLBACK[
    ((dayOfYear % VERSE_OF_DAY_FALLBACK.length) + VERSE_OF_DAY_FALLBACK.length) %
      VERSE_OF_DAY_FALLBACK.length
  ];
}

const SERVER_VERSE_TIMEOUT_MS = 5000;

// Server-side verse of the day: tries the upstream API with a short timeout,
// then falls back to the static list so the homepage never errors on load.
export async function fetchVerseOfTheDayServer(): Promise<VerseDetails> {
  const data = await fetchVerseOfTheDay(undefined, SERVER_VERSE_TIMEOUT_MS);
  const details = data?.verse?.details;
  if (details?.text && details?.reference) return details;
  return verseOfDayFallback();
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

// Maps the SuperSearch nested shape (verses → bible → chapter → verse →
// { text }) into flat SearchResults. Handles multi-verse ranges because it
// iterates every entry rather than trusting chapter_verse.
function mapSuperSearchResults(
  data: SuperSearchResponse | null,
  version: string
): SearchResult[] {
  const results: SearchResult[] = [];
  for (const item of data?.results ?? []) {
    const bibleVerses =
      item.verses?.[version] ?? Object.values(item.verses ?? {})[0];
    for (const [chapter, verses] of Object.entries(bibleVerses ?? {})) {
      for (const [verse, entry] of Object.entries(verses ?? {})) {
        if (!entry?.text) continue;
        results.push({
          book: item.book_name,
          chapter: Number(chapter),
          verse: Number(verse),
          text: entry.text,
        });
      }
    }
  }
  return results;
}

// Enhanced Keyword + Reference Search
export async function searchBibleVerses(
  query: string,
  version = "kjv"
): Promise<SearchResult[]> {
  const trimmed = query.trim();

  // Reference-shaped queries go to bible-api.com in canonical form
  // ("Jn 3:16" → "John 3:16"). Invalid references return no results — the
  // UI explains what is wrong instead of hitting the API.
  const analysis = analyzeReference(trimmed);
  // Known-book references that fail bounds, and near-miss book typos with a
  // suggestion, get an explanatory message instead of API results. Anything
  // else (including unknown book text with no close match) is a keyword
  // search — e.g. "love 2024" must not be swallowed as a bad reference.
  if (
    analysis.status === "bad-chapter" ||
    analysis.status === "bad-verse" ||
    (analysis.status === "unknown-book" && analysis.suggestion)
  ) {
    return [];
  }
  if (analysis.status === "ok") {
    const { ref } = analysis;
    const canonical = `${ref.book} ${ref.chapter}${
      ref.verse ? `:${ref.verse}` : ""
    }`;
    const outcome = await fetchJsonOutcome<BibleApiSearchResponse>(
      `${BIBLE_API_BASE_URL}${encodeURIComponent(canonical)}?translation=${version}`,
      0 // no cache for search results
    );
    if (!outcome) throw new Error("Search request failed");
    if (outcome.status < 200 || outcome.status >= 300) {
      throw new Error(`Search failed: HTTP ${outcome.status}`);
    }
    return (
      outcome.data?.verses?.map((v) => ({
        book: v.book_name,
        chapter: v.chapter,
        verse: v.verse,
        text: v.text,
      })) ?? []
    );
  }

  const keywordUrl = `${BIBLE_SUPERSEARCH_QUERY_URL}?bible=${version}&search=${encodeURIComponent(
    trimmed
  )}`;
  const outcome = await fetchJsonOutcome<SuperSearchResponse>(keywordUrl, 0);

  if (!outcome) throw new Error("Search request failed");

  // SuperSearch returns HTTP 400 + errors:["Your search produced no results."]
  // for a genuine empty result — that is NOT an upstream failure.
  const noResults =
    outcome.data?.errors?.some((e) => /no results/i.test(e)) ?? false;
  if (outcome.status === 400 && noResults) return [];
  if (outcome.status < 200 || outcome.status >= 300) {
    throw new Error(`Search failed: HTTP ${outcome.status}`);
  }

  const results = mapSuperSearchResults(outcome.data, version);
  if (results.length > 0) return results;

  // 2xx but nothing mapped — best-effort fallback to bible-api.com.
  const fallback = await fetchJsonOutcome<BibleApiSearchResponse>(
    `${BIBLE_API_BASE_URL}${encodeURIComponent(trimmed)}?translation=${version}`,
    0
  );
  if (!fallback || fallback.status < 200 || fallback.status >= 300) {
    return [];
  }
  return (
    fallback.data?.verses?.map((v) => ({
      book: v.book_name,
      chapter: v.chapter,
      verse: v.verse,
      text: v.text,
    })) ?? []
  );
}
