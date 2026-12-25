"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { searchBibleVerses, SearchResult, resolveScriptureQuery, buildChapterVerseHref } from "@/lib/bibleApi";
import { usePathname } from "next/navigation";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from "@/lib/recentSearches";
import { Loader2, Search, Compass, ArrowUp, ArrowRight, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { SEARCH_DEBOUNCE_MS, SCROLL_OFFSET_PX } from "@/lib/constants";

const SEARCH_ERROR_MSG =
  "Something went wrong with the connection. Please try again.";
const EMPTY_HINT =
  "No verses matched that search. Try a reference like John 3:16 or a different keyword.";

// Helper for generating varied grid spans
const getCardSpan = (textLength: number): string => {
  if (textLength < 60) return "col-span-full sm:col-span-3 lg:col-span-2";
  if (textLength < 120) return "col-span-full sm:col-span-3 lg:col-span-3";
  return "col-span-full sm:col-span-6 lg:col-span-4";
};

const getCardHeight = (textLength: number): string => {
  if (textLength < 60) return "min-h-[7rem]";
  if (textLength < 120) return "min-h-[10rem]";
  return "min-h-[14rem]";
};

interface SearchExplorerProps {
  initialQuery: string;
  initialResults: SearchResult[];
  initialError: string | null;
  initialEmpty: boolean;
}

const SearchExplorer: React.FC<SearchExplorerProps> = ({
  initialQuery,
  initialResults,
  initialError,
  initialEmpty,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResult[]>(initialResults);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [empty, setEmpty] = useState(initialEmpty);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const [retryNonce, setRetryNonce] = useState(0);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null); // For scrolling to top
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isFirstRun = useRef(true);

  const trimmedQuery = query.trim();
  const pathname = usePathname();

  // Shared with the navbar quick-jump: references (all 66 books +
  // abbreviations) get a deep-link card; invalid references explain why;
  // everything else is a keyword search.
  const resolution = useMemo(
    () => (trimmedQuery ? resolveScriptureQuery(trimmedQuery) : null),
    [trimmedQuery]
  );
  const goToHref =
    resolution?.type === "reference" ? resolution.href : null;
  const goToLabel =
    resolution?.type === "reference" ? resolution.label : null;

  // Dismissible explanation for invalid references. Hidden again as soon as
  // the query changes (edit/Escape), on outside click, or on page change.
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const invalidMessage =
    resolution?.type === "invalid" && dismissedFor !== trimmedQuery
      ? resolution.message
      : null;

  useEffect(() => {
    setDismissedFor(null);
  }, [pathname]);

  useEffect(() => {
    if (!invalidMessage) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-ref-message]")) return;
      setDismissedFor(trimmedQuery);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDismissedFor(trimmedQuery);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [invalidMessage, trimmedQuery]);

  // Recent searches live in localStorage — load after mount to avoid
  // hydration mismatch (storage is empty during SSR).
  useEffect(() => {
    setRecents(getRecentSearches());
  }, []);

  const recordRecent = useCallback((q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    addRecentSearch(trimmed);
    setRecents(getRecentSearches());
  }, []);

  // "/" focuses search from anywhere except form fields; Escape clears the
  // input, or blurs it when already empty.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const t = e.target as HTMLElement | null;
        if (
          t &&
          (t.tagName === "INPUT" ||
            t.tagName === "TEXTAREA" ||
            t.tagName === "SELECT" ||
            t.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      recordRecent(query);
    } else if (e.key === "Escape") {
      if (query) setQuery("");
      else inputRef.current?.blur();
    }
  };

  // Debounced search effect. The first run skips the fetch when the query
  // matches what the server already rendered (?q=...).
  useEffect(() => {
    const timeout = setTimeout(async () => {
      const trimmed = query.trim();

      if (isFirstRun.current) {
        isFirstRun.current = false;
        if (trimmed === initialQuery) return;
      }

      if (!trimmed) {
        setResults([]);
        setError(null);
        setEmpty(false);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const data = await searchBibleVerses(trimmed);

        setResults(data);
        setEmpty(data.length === 0);
      } catch (err) {
        console.error("Search failed:", err);
        setError(SEARCH_ERROR_MSG);
        setResults([]);
        setEmpty(false);
      } finally {
        setLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [query, initialQuery, retryNonce]);

  // ✅ Auto-scroll to results when they appear
  useEffect(() => {
    if (!loading && results.length > 0 && resultsRef.current) {
      const yOffset = SCROLL_OFFSET_PX;
      const elementTop =
        resultsRef.current.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: elementTop + yOffset, behavior: "smooth" });
    }
  }, [loading, results]);

  // ✅ Show/hide "Back to Top" button on scroll
  useEffect(() => {
    const handleScroll = () => {
      setShowTopBtn(window.scrollY > 600);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleResultClick = () => {
    recordRecent(query);
  };

  const resultHref = (r: SearchResult) =>
    buildChapterVerseHref({
      book: r.book,
      chapter: r.chapter,
      verse: r.verse,
    });

  // ✅ Scroll to top function
  const scrollToTop = () => {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const showIdleState = !trimmedQuery && !loading && results.length === 0;

  return (
    <div ref={topRef} className="min-h-[50vh]">
      {/* Main Content */}
      <div className="relative z-10 max-w-7xl mx-auto">
        {/* Header */}
        {results.length === 0 && !loading && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="text-center mb-16 mt-0 sm:mt-8"
          >
            <h1 className="text-4xl sm:text-6xl font-extrabold text-olive drop-shadow-md inline-flex items-center">
              The Scripture Compass
              <Compass className="w-10 h-10 ml-4 text-olive" />
            </h1>
            <p className="mt-2 text-xl italic text-crimson">
              Navigate the text, verse by verse.
            </p>
          </motion.div>
        )}

        {/* Search Bar */}
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 700, damping: 40 }}
          className="sticky top-4 z-20 p-3 bg-parchment/95 backdrop-blur-sm rounded-2xl shadow-lg border border-olive/10 max-w-3xl mx-auto"
        >
          <div className="flex w-full relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-crimson" />
            <input
              ref={inputRef}
              type="text"
              aria-label="Search for a Bible verse (e.g., John 3 or John 3:16)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search by reference (e.g., John 3:16) or keywords"
              className="flex-1 p-4 pl-12 pr-16 rounded-full border border-olive/30 shadow-md focus:outline-none focus:ring-4 focus:ring-crimson/40 text-lg text-ink"
            />
            <kbd
              aria-hidden="true"
              className="absolute right-5 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center rounded border border-olive/30 bg-parchment px-2 py-0.5 text-xs font-semibold text-taupe"
            >
              /
            </kbd>
          </div>
        </motion.div>

        {/* Recent searches + examples (idle state) */}
        {showIdleState && (
          <div className="mt-8 max-w-3xl mx-auto text-center" role="status">
            {recents.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-center gap-3 mb-3">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-taupe">
                    Recent searches
                  </h2>
                  <button
                    onClick={() => {
                      clearRecentSearches();
                      setRecents([]);
                    }}
                    className="text-xs font-semibold text-crimson underline underline-offset-2 hover:text-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson rounded"
                  >
                    Clear
                  </button>
                </div>
                <ul className="flex flex-wrap justify-center gap-2">
                  {recents.map((recent) => (
                    <li key={recent}>
                      <button
                        onClick={() => setQuery(recent)}
                        className="rounded-full border border-olive/30 bg-parchment/70 px-4 py-1.5 text-sm text-ink hover:border-olive hover:bg-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                      >
                        {recent}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-olive italic">
              Try a reference like{" "}
              <button
                onClick={() => setQuery("John 3:16")}
                className="font-semibold text-wine underline underline-offset-2 hover:text-claret focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson rounded"
              >
                John 3:16
              </button>{" "}
              or a keyword like{" "}
              <button
                onClick={() => setQuery("love")}
                className="font-semibold text-wine underline underline-offset-2 hover:text-claret focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson rounded"
              >
                love
              </button>
              .
            </p>
          </div>
        )}

        {/* "Go to reference" deep-link */}
        {goToHref && goToLabel && (
          <div className="mt-8 max-w-3xl mx-auto">
            <Link
              href={goToHref}
              className="flex items-center justify-between rounded-2xl border-2 border-olive bg-parchment/90 px-6 py-4 shadow-lg hover:bg-parchment hover:shadow-xl transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-crimson/40"
            >
              <span className="text-olive font-semibold">
                Go to <span className="text-crimson">{goToLabel}</span>
              </span>
              <span aria-hidden="true" className="text-crimson text-xl">
                →
              </span>
            </Link>
          </div>
        )}

        {/* Explanation for invalid references (bad chapter/verse, book typo) */}
        {invalidMessage && (
          <div
            data-ref-message
            role="status"
            className="mt-6 max-w-3xl mx-auto flex items-start justify-between gap-3 rounded-xl border border-olive/30 bg-parchment/80 px-4 py-3 shadow-sm"
          >
            <p className="text-sm text-olive">{invalidMessage}</p>
            <button
              onClick={() => setDismissedFor(trimmedQuery)}
              aria-label="Dismiss message"
              className="shrink-0 rounded p-1 text-olive hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Search Results */}
        <section ref={resultsRef} className="mt-12 pt-4">
          {/* Status region: announced to assistive tech */}
          <div aria-live="polite">
            {loading && (
              <div
                role="status"
                className="flex justify-center my-12"
              >
                <Loader2 className="w-10 h-10 animate-spin text-crimson" />
                <p className="ml-3 text-xl text-olive font-semibold">
                  Fetching your scripture...
                </p>
              </div>
            )}

            {!loading && error && (
              <div
                role="alert"
                className="mt-8 text-center p-4 bg-petal/70 rounded-xl border border-crimson/50 max-w-lg mx-auto"
              >
                <p className="text-crimson text-lg">{error}</p>
                <button
                  onClick={() => setRetryNonce((n) => n + 1)}
                  className="mt-3 rounded-full border border-crimson/50 px-5 py-1.5 text-sm font-semibold text-crimson hover:bg-crimson/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                >
                  Retry
                </button>
              </div>
            )}

            {!loading && !error && empty && (
              <p
                role="status"
                className="text-olive text-center mt-8 text-lg p-4 bg-parchment/60 rounded-xl border border-olive/20 max-w-lg mx-auto"
              >
                {EMPTY_HINT}
              </p>
            )}
          </div>

          <AnimatePresence>
            {results.length > 0 && (
              <motion.ul
                className="grid grid-cols-6 gap-6 mt-8 auto-rows-max"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
              >
                {results.map((r, idx) => (
                  <motion.li
                    key={`${r.book}-${r.chapter}-${r.verse}-${idx}`}
                    initial={{ opacity: 0, scale: 0.7, y: 50 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{
                      type: "spring",
                      stiffness: 150,
                      damping: 15,
                      delay: idx * 0.03,
                    }}
                    className={getCardSpan(r.text.length)}
                  >
                    <Link
                      href={resultHref(r)}
                      onClick={handleResultClick}
                      className={`${getCardHeight(
                        r.text.length
                      )} group p-5 rounded-xl shadow-lg border border-olive/10 bg-parchment/70 backdrop-blur-sm
                      hover:shadow-2xl hover:border-olive transition-all duration-300
                      transform hover:scale-[1.03] flex flex-col justify-between
                      focus:outline-none focus-visible:ring-4 focus-visible:ring-crimson/40`}
                    >
                      <p className="font-serif text-base italic leading-snug text-ink overflow-hidden">
                        {r.text}
                      </p>
                      <div className="mt-4 pt-2 border-t border-olive/40 flex justify-between items-center">
                        <span className="text-xs font-sans text-crimson font-bold">
                          {r.book} {r.chapter}:{r.verse}
                        </span>
                        <ArrowRight
                          className="w-4 h-4 text-olive opacity-0 group-hover:opacity-60 transition-opacity"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </section>
      </div>

      {/* ✅ Floating Back-to-Top Button */}
      <AnimatePresence>
        {showTopBtn && (
          <motion.button
            onClick={scrollToTop}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.3 }}
            className="fixed bottom-40 right-8 z-50 p-4 rounded-full bg-crimson text-white shadow-xl hover:bg-olive hover:text-parchment transition-all duration-300"
            aria-label="Scroll to top"
          >
            <ArrowUp className="w-6 h-6" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SearchExplorer;
