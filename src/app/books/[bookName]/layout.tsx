import type { Metadata } from "next";
import { BOOK_CHAPTERS, BOOK_ORDER } from "@/lib/bibleApi";
import { siteUrl } from "@/lib/siteUrl";

interface Props {
  params: Promise<{ bookName: string }>;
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
  const { bookName } = await params;
  const book = decodeParam(bookName);
  const isKnown = BOOK_ORDER.includes(book as (typeof BOOK_ORDER)[number]);
  const chapters = isKnown ? BOOK_CHAPTERS[book] : undefined;

  return {
    title: isKnown ? `${book} — All Chapters` : book,
    ...(isKnown ? {} : { robots: { index: false, follow: false } }),
    description: isKnown
      ? `Read ${book} online free. Browse all ${chapters} chapters and every verse, save favorites and notes, and study with AI.`
      : `Read ${book} online free on Bible Nav.`,
    alternates: {
      canonical: `${siteUrl()}/books/${encodeURIComponent(book)}`,
    },
    openGraph: {
      title: `${book} — Bible Nav`,
      description: isKnown
        ? `Read ${book}: all ${chapters} chapters and verses, free online.`
        : `Read ${book} free on Bible Nav.`,
      url: `${siteUrl()}/books/${encodeURIComponent(book)}`,
      type: "book",
    },
  };
}

export default function BookLayout({ children }: Props) {
  return children;
}
