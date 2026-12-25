// E2E-only upstream mock. Loaded via `node --require` into the Next.js server
// process (see e2e/run-server.cjs) so server-side fetches to the Bible APIs
// return deterministic data. Browser requests are mocked separately with
// page.route in the specs. Any non-Bible host passes through untouched.
"use strict";

const HOSTS = new Set([
  "bible-api.com",
  "www.bible-api.com",
  "api.biblesupersearch.com",
  "beta.ourmanna.com",
]);

// [name, chapters] — canonical names must match BOOK_ORDER in src/lib/bibleApi.ts
const BOOKS = [
  ["Genesis", 50], ["Exodus", 40], ["Leviticus", 27], ["Numbers", 36],
  ["Deuteronomy", 34], ["Joshua", 24], ["Judges", 21], ["Ruth", 4],
  ["1 Samuel", 31], ["2 Samuel", 24], ["1 Kings", 22], ["2 Kings", 25],
  ["1 Chronicles", 29], ["2 Chronicles", 36], ["Ezra", 10], ["Nehemiah", 13],
  ["Esther", 10], ["Job", 42], ["Psalms", 150], ["Proverbs", 31],
  ["Ecclesiastes", 12], ["Song of Solomon", 8], ["Isaiah", 66],
  ["Jeremiah", 52], ["Lamentations", 5], ["Ezekiel", 48], ["Daniel", 12],
  ["Hosea", 14], ["Joel", 3], ["Amos", 9], ["Obadiah", 1], ["Jonah", 4],
  ["Micah", 7], ["Nahum", 3], ["Habakkuk", 3], ["Zephaniah", 3],
  ["Haggai", 2], ["Zechariah", 14], ["Malachi", 4],
  ["Matthew", 28], ["Mark", 16], ["Luke", 24], ["John", 21], ["Acts", 28],
  ["Romans", 16], ["1 Corinthians", 16], ["2 Corinthians", 13],
  ["Galatians", 6], ["Ephesians", 6], ["Philippians", 4], ["Colossians", 4],
  ["1 Thessalonians", 5], ["2 Thessalonians", 3], ["1 Timothy", 6],
  ["2 Timothy", 4], ["Titus", 3], ["Philemon", 1], ["Hebrews", 13],
  ["James", 5], ["1 Peter", 5], ["2 Peter", 3], ["1 John", 5],
  ["2 John", 1], ["3 John", 1], ["Jude", 1], ["Revelation", 22],
];

const VOTD = {
  verse: {
    details: {
      text: "For God so loved the world, that he gave his only begotten Son.",
      reference: "John 3:16",
      version: "KJV",
    },
  },
};

const SUPERSEARCH_BOOKS = {
  results: BOOKS.map(([name, chapters], i) => ({
    id: i + 1,
    name,
    shortname: name.slice(0, 3),
    chapters,
    chapter_verses: {},
  })),
};

const chapterVerses = (book, chapter) =>
  [1, 2, 3].map((v) => ({
    book_name: book,
    chapter: Number(chapter),
    verse: v,
    text: `Mock verse ${v} of ${book} ${chapter}.`,
  }));

const bibleApiChapter = (book, chapter) => ({
  verses: chapterVerses(book, chapter),
  translation_name: "web",
});

const bibleApiReference = () => ({
  verses: [
    {
      book_name: "John",
      chapter: 3,
      verse: 16,
      text: "For God so loved the world, that he gave his only begotten Son.",
    },
  ],
  translation_name: "KJV",
});

const supersearchChapter = () => ({
  results: {
    verses: [1, 2, 3].map((v) => ({
      verse_id: `v${v}`,
      verse: v,
      text: `Mock verse ${v}.`,
      chapter_id: "c1",
    })),
  },
});

const supersearchQuery = () => ({
  results: [
    {
      book_name: "John",
      verses: {
        kjv: {
          "3": {
            "16": {
              text: "For God so loved the world, that he gave his only begotten Son.",
            },
          },
        },
      },
    },
  ],
});

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function mockResponse(url) {
  const { hostname, pathname, searchParams } = url;

  if (hostname === "beta.ourmanna.com") return json(VOTD);

  if (hostname === "api.biblesupersearch.com") {
    if (pathname.endsWith("/books")) return json(SUPERSEARCH_BOOKS);
    if (pathname.endsWith("/verses")) return json(supersearchChapter());
    // Query endpoint: /api/?bible=kjv&search=...
    return json(supersearchQuery());
  }

  if (hostname === "bible-api.com" || hostname === "www.bible-api.com") {
    // Chapter fetches look like /Genesis+1 or /1%20Samuel+1 (book+chapter).
    const decoded = decodeURIComponent(pathname.replace(/^\//, ""));
    const chapterMatch = decoded.match(/^(.+?)\+(\d+)$/);
    if (chapterMatch) {
      return json(bibleApiChapter(chapterMatch[1], chapterMatch[2]));
    }
    // Everything else (references like "John 3:16", keywords) gets verses.
    return json(bibleApiReference());
  }

  return null;
}

const realFetch = globalThis.fetch;
globalThis.fetch = async function patchedFetch(input, init) {
  let url;
  try {
    url = new URL(typeof input === "string" ? input : input.url);
  } catch {
    return realFetch(input, init);
  }
  if (!HOSTS.has(url.hostname)) return realFetch(input, init);
  const response = mockResponse(url);
  return response ?? realFetch(input, init);
};
