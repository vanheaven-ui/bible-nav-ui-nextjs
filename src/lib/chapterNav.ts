import { BOOK_CHAPTERS, BOOK_ORDER } from "./bibleApi";

export interface ChapterRef {
  bookName: string;
  chapterNumber: number;
}

export interface ChapterNav {
  prev: ChapterRef | null;
  next: ChapterRef | null;
}

// Resolves the previous/next chapter across book boundaries, e.g.
// Genesis 50 → Exodus 1 and Malachi 4 → Matthew 1. Returns null at the
// canonical ends (Genesis 1 has no prev, Revelation 22 has no next).
export function getAdjacentChapters(
  bookName: string,
  chapterNumber: number
): ChapterNav {
  const bookIndex = (BOOK_ORDER as readonly string[]).indexOf(bookName);
  if (bookIndex === -1) return { prev: null, next: null };

  const chapterCount = BOOK_CHAPTERS[bookName] ?? 0;
  if (chapterNumber < 1 || chapterNumber > chapterCount) {
    return { prev: null, next: null };
  }
  const ref = (bookIdx: number, chapter: number): ChapterRef => ({
    bookName: BOOK_ORDER[bookIdx],
    chapterNumber: chapter,
  });

  let prev: ChapterRef | null = null;
  if (chapterNumber > 1) {
    prev = ref(bookIndex, chapterNumber - 1);
  } else if (bookIndex > 0) {
    const prevBook = BOOK_ORDER[bookIndex - 1];
    prev = ref(bookIndex - 1, BOOK_CHAPTERS[prevBook]);
  }

  let next: ChapterRef | null = null;
  if (chapterNumber < chapterCount) {
    next = ref(bookIndex, chapterNumber + 1);
  } else if (bookIndex < BOOK_ORDER.length - 1) {
    next = ref(bookIndex + 1, 1);
  }

  return { prev, next };
}
