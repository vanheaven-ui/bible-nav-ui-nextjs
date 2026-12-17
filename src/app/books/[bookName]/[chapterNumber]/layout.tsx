import type { Metadata } from "next";
import { BOOK_CHAPTERS, BOOK_ORDER } from "@/lib/bibleApi";
import { siteUrl } from "@/lib/siteUrl";

interface Props {
  params: Promise<{ bookName: string; chapterNumber: string }>;
  children: React.ReactNode;
}

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { bookName, chapterNumber } = await params;
  const book = decodeParam(bookName);
  const chapter = decodeParam(chapterNumber);
  const url = `${siteUrl()}/books/${encodeURIComponent(book)}/${encodeURIComponent(chapter)}`;
  const isKnown = BOOK_ORDER.includes(book as (typeof BOOK_ORDER)[number]);
  const chapterNum = Number(chapter);
  const isValidChapter =
    isKnown &&
    Number.isInteger(chapterNum) &&
    chapterNum >= 1 &&
    chapterNum <= (BOOK_CHAPTERS[book] ?? 0);

  return {
    title: `${book} ${chapter}`,
    ...(isValidChapter ? {} : { robots: { index: false, follow: false } }),
    description: isKnown
      ? `Read ${book} chapter ${chapter} online free. Every verse, plus favorites, notes and AI study tools.`
      : `Read ${book} ${chapter} free on Bible Nav.`,
    alternates: { canonical: url },
    openGraph: {
      title: `${book} ${chapter} — Bible Nav`,
      description: `Read ${book} chapter ${chapter} online free.`,
      url,
      type: "article",
    },
  };
}

export default async function ChapterLayout({ params, children }: Props) {
  const { bookName, chapterNumber } = await params;
  const book = decodeParam(bookName);
  const chapter = decodeParam(chapterNumber);
  const base = siteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Chapter",
    name: `${book} ${chapter}`,
    url: `${base}/books/${encodeURIComponent(book)}/${encodeURIComponent(chapter)}`,
    isPartOf: {
      "@type": "Book",
      name: book,
      url: `${base}/books/${encodeURIComponent(book)}`,
    },
    position: Number(chapter) || undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {children}
    </>
  );
}
