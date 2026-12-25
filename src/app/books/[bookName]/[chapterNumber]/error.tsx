"use client";

import Link from "next/link";

export default function ChapterError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-4 pt-14 text-taupe"
      role="alert"
    >
      <div className="max-w-md w-full p-8 rounded-xl shadow-xl bg-parchment/80 border border-olive/30 text-center space-y-4">
        <h1 className="text-2xl font-bold text-olive">
          Something went wrong
        </h1>
        <p className="text-taupe">
          We couldn&apos;t load this chapter. Please try again.
        </p>
        <div className="flex justify-center gap-4">
          <button
            onClick={reset}
            className="px-5 py-2 rounded-full bg-crimson text-white font-semibold hover:bg-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          >
            Try again
          </button>
          <Link
            href="/books"
            className="px-5 py-2 rounded-full border border-olive/40 text-olive font-semibold hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-olive"
          >
            All books
          </Link>
        </div>
      </div>
    </div>
  );
}
