"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { buildChapterVerseHref, parseBibleReference } from "../lib/bibleApi";

interface ReferenceJumpProps {
  variant?: "desktop" | "mobile";
  onNavigate?: () => void;
}

// Compact "John 3:16" jump field. Parsing/validation is shared with the
// search page via parseBibleReference; invalid input shows an inline alert.
const ReferenceJump: React.FC<ReferenceJumpProps> = ({
  variant = "desktop",
  onNavigate,
}) => {
  const router = useRouter();
  const inputId = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ref = parseBibleReference(value);
    if (!ref) {
      setError('Try a reference like "John 3:16" or "Genesis 1".');
      return;
    }
    setError(null);
    onNavigate?.();
    router.push(buildChapterVerseHref(ref));
  };

  const isMobile = variant === "mobile";

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={isMobile ? "relative w-full" : "relative flex items-center"}
    >
      <label htmlFor={inputId} className="sr-only">
        Go to Bible reference
      </label>
      <input
        id={inputId}
        type="text"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (error) setError(null);
        }}
        placeholder='e.g. John 3:16'
        autoComplete="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={
          isMobile
            ? "h-11 w-full rounded-xl border border-sand bg-parchment/80 px-4 text-base text-ink placeholder:text-taupe/60 focus:outline-none focus:ring-2 focus:ring-olive/40"
            : "h-9 w-32 rounded-full border border-sand bg-parchment/70 px-3 text-sm text-ink placeholder:text-taupe/60 focus:outline-none focus:ring-2 focus:ring-olive/40 xl:w-40"
        }
      />
      <button
        type="submit"
        className={
          isMobile
            ? "absolute right-1 top-1 h-9 rounded-lg bg-olive px-4 text-sm font-semibold text-parchment transition-colors hover:bg-ink"
            : "ml-1 h-9 flex-shrink-0 rounded-full bg-olive px-3 text-sm font-semibold text-parchment transition-colors hover:bg-ink"
        }
      >
        Go
      </button>
      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className={
            isMobile
              ? "mt-2 text-sm text-crimson"
              : "absolute left-0 top-full z-50 mt-2 w-60 rounded-lg border border-crimson/30 bg-parchment px-3 py-2 text-xs text-crimson shadow-lg"
          }
        >
          {error}
        </p>
      )}
    </form>
  );
};

export default ReferenceJump;
