import Link from "next/link";
import type { ChapterRef } from "@/lib/chapterNav";

interface ChapterNavProps {
  prev: ChapterRef | null;
  next: ChapterRef | null;
}

function chapterHref(ref: ChapterRef): string {
  return `/books/${encodeURIComponent(ref.bookName)}/${ref.chapterNumber}`;
}

function chapterLabel(ref: ChapterRef): string {
  return `${ref.bookName} ${ref.chapterNumber}`;
}

const linkClass =
  "inline-flex items-center gap-1 rounded-lg border border-olive/30 bg-parchment/70 px-3 py-1.5 text-sm font-semibold text-olive transition-colors hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson";

// Prev/next chapter links, rendered at the top and bottom of a chapter.
// Server-rendered inside the chapter page's SSR'd client island.
export default function ChapterNav({ prev, next }: ChapterNavProps) {
  return (
    <nav
      aria-label="Chapter navigation"
      className="flex items-center justify-between gap-4"
    >
      {prev ? (
        <Link
          href={chapterHref(prev)}
          aria-label={`Previous chapter: ${chapterLabel(prev)}`}
          className={linkClass}
        >
          ← {chapterLabel(prev)}
        </Link>
      ) : (
        <span className="text-sm text-taupe/60">No previous chapter</span>
      )}

      {next ? (
        <Link
          href={chapterHref(next)}
          aria-label={`Next chapter: ${chapterLabel(next)}`}
          className={linkClass}
        >
          {chapterLabel(next)} →
        </Link>
      ) : (
        <span className="text-sm text-taupe/60">No next chapter</span>
      )}
    </nav>
  );
}
