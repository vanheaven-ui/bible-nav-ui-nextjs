"use client";

import Link from "next/link";

export default function SearchError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      className="relative z-10 min-h-[50vh] flex flex-col items-center justify-center px-4 text-[#495057]"
      role="alert"
    >
      <div className="max-w-md w-full p-8 rounded-xl shadow-xl bg-[#f9f5e7]/80 border border-[#6b705c]/30 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#6b705c]">
          Something went wrong
        </h1>
        <p className="text-[#495057]">
          We couldn&apos;t load the search page. Please try again.
        </p>
        <div className="flex justify-center gap-4">
          <button
            onClick={reset}
            className="px-5 py-2 rounded-full bg-[#a4161a] text-white font-semibold hover:bg-[#822121] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#a4161a]"
          >
            Try again
          </button>
          <Link
            href="/"
            className="px-5 py-2 rounded-full border border-[#6b705c]/40 text-[#6b705c] font-semibold hover:bg-[#6b705c]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6b705c]"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
