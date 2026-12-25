import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import {
  BOOK_CHAPTERS,
  BOOK_ORDER,
  fetchBibleChapter,
} from "@/lib/bibleApi";
import { getAdjacentChapters } from "@/lib/chapterNav";

// ssr stays enabled: verse text must remain in the server HTML. The client
// island (framer-motion, slate editor) loads as a separate chunk.
const ChapterVersesClient = dynamic(
  () => import("@/components/ChapterVersesClient")
);

// On-demand ISR: no build-time pre-render of ~1,189 chapters; each chapter
// renders on first request and is cached for 12h (matches the Bible API
// fetch revalidate in bibleApi.ts).
export const revalidate = 43200;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

interface Props {
  params: Promise<{ bookName: string; chapterNumber: string }>;
}

export default async function ChapterVersesPage({ params }: Props) {
  const { bookName, chapterNumber } = await params;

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

  const { prev, next } = getAdjacentChapters(book, chapter);

  return (
    <ChapterVersesClient
      key={`${book}-${chapter}`}
      bookName={book}
      chapterNumber={chapter}
      verses={verses}
      prevChapter={prev}
      nextChapter={next}
    />
  );
}
