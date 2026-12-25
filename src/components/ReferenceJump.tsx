"use client";

import React, { useEffect, useId, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { resolveScriptureQuery } from "../lib/bibleApi";

interface ReferenceJumpProps {
  variant?: "desktop" | "mobile";
  onNavigate?: () => void;
}

// Compact "John 3:16" jump field. Shares resolveScriptureQuery with the
// /search page: valid references (all 66 books + abbreviations) open the
// chapter with the verse highlighted, keywords go to /search results, and
// invalid references show an explanatory message.
const ReferenceJump: React.FC<ReferenceJumpProps> = ({
  variant = "desktop",
  onNavigate,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const inputId = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Message is tied to the query it was shown for: editing, Escape, or a
  // page change dismisses it.
  const [errorFor, setErrorFor] = useState<string | null>(null);

  // Page change dismisses any open message.
  useEffect(() => {
    setError(null);
    setErrorFor(null);
  }, [pathname]);

  const showError = (message: string, forQuery: string) => {
    setError(message);
    setErrorFor(forQuery);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    const resolution = resolveScriptureQuery(trimmed);
    if (resolution.type === "invalid") {
      showError(resolution.message, trimmed);
      return;
    }
    setError(null);
    setErrorFor(null);
    onNavigate?.();
    router.push(
      resolution.type === "reference"
        ? resolution.href
        : `/search?q=${encodeURIComponent(trimmed)}`
    );
  };

  const isMobile = variant === "mobile";
  const visibleError =
    error && errorFor !== null && value.trim() === errorFor ? error : null;

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={isMobile ? "relative w-full" : "relative flex items-center"}
    >
      <label htmlFor={inputId} className="sr-only">
        Go to Bible reference or search
      </label>
      <input
        id={inputId}
        type="text"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (errorFor !== null && e.target.value.trim() !== errorFor) {
            setError(null);
            setErrorFor(null);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setError(null);
            setErrorFor(null);
            (e.target as HTMLInputElement).blur();
          }
        }}
        onBlur={() => {
          // Outside click dismisses the message (it reappears only if the
          // same invalid query is submitted again).
          setError(null);
          setErrorFor(null);
        }}
        placeholder='e.g. John 3:16'
        autoComplete="off"
        spellCheck={false}
        aria-invalid={visibleError ? true : undefined}
        aria-describedby={visibleError ? `${inputId}-error` : undefined}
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
      {visibleError && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className={
            isMobile
              ? "mt-2 text-sm text-crimson"
              : "absolute left-0 top-full z-50 mt-2 w-60 rounded-lg border border-crimson/30 bg-parchment px-3 py-2 text-xs text-crimson shadow-lg"
          }
        >
          {visibleError}
        </p>
      )}
    </form>
  );
};

export default ReferenceJump;
