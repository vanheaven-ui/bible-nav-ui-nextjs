import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import {
  BOOK_CHAPTERS,
  BOOK_ORDER,
  fetchBibleChapter,
} from "@/lib/bibleApi";

// ssr stays enabled: verse text must remain in the server HTML. The client
// island (framer-motion, slate editor) loads as a separate chunk.
const ChapterVersesClient = dynamic(
  () => import("@/components/ChapterVersesClient")
);

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

interface Props {
  params: Promise<{ bookName: string; chapterNumber: string }>;
  searchParams: Promise<{ verse?: string }>;
}

export default async function ChapterVersesPage({ params, searchParams }: Props) {
  const { bookName, chapterNumber } = await params;
  const { verse } = await searchParams;

  const book = decodeParam(bookName);
  const chapter = Number(decodeParam(chapterNumber));

  const chapterCount = BOOK_CHAPTERS[book];
  const isValid =
    (BOOK_ORDER as readonly string[]).includes(book) &&
    Number.isInteger(chapter) &&
    chapter >= 1 &&
    chapter <= (chapterCount ?? 0);
  if (!isValid) notFound();

  const data = await fetchBibleChapter(book, chapter);
  const verses = (data?.verses ?? []).map((v) => ({
    verse_number: v.verse,
    text: v.text,
  }));

  return (
    <ChapterVersesClient
      bookName={book}
      chapterNumber={chapter}
      verses={verses}
      scrollToVerse={typeof verse === "string" ? verse : null}
    />
  );
}
