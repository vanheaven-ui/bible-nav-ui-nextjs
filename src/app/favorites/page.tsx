"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { getFavoriteVerses, deleteFavoriteVerse } from "@/lib/backendApi";
import Link from "next/link";
import { XCircle, Loader2 } from "lucide-react";
import PageBackground from "@/components/PageBackground";

interface FavoriteVerse {
  id: string;
  book: string;
  chapter: number;
  verseNumber: number;
  verseText: string;
  createdAt: Date;
}

const dateOptions: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "long",
  day: "numeric",
};

const FavoritesPage: React.FC = () => {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [favorites, setFavorites] = useState<FavoriteVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const removeButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const listRef = useRef<HTMLElement>(null);

  const isGuest = status === "unauthenticated";

  // Fetch user favorites (signed-in users only; guests see a sign-in prompt)
  const fetchFavorites = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const { verses } = await getFavoriteVerses();
      setFavorites(
        verses.map((v) => ({ ...v, createdAt: new Date(v.createdAt) }))
      );
    } catch (err) {
      console.error(err);
      setError("Failed to load your favorite verses. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (status === "loading") return;
    if (isGuest) {
      setLoading(false);
      return;
    }
    fetchFavorites();
  }, [status, isGuest, fetchFavorites, reloadKey]);

  // Escape cancels the inline delete confirm and returns focus to the
  // Remove button that opened it.
  useEffect(() => {
    if (!confirmingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfirmingId(null);
        removeButtonRefs.current.get(confirmingId)?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmingId]);

  const cancelDelete = (id: string) => {
    setConfirmingId(null);
    removeButtonRefs.current.get(id)?.focus();
  };

  // Optimistic removal with rollback on failure (restores original index).
  const handleDelete = async (id: string) => {
    const removedIndex = favorites.findIndex((v) => v.id === id);
    const removed = favorites[removedIndex];
    setConfirmingId(null);
    setActionError(null);
    setFavorites((prev) => prev.filter((v) => v.id !== id));
    try {
      await deleteFavoriteVerse(id);
      listRef.current?.focus({ preventScroll: true });
    } catch (err) {
      console.error(err);
      if (removed) {
        setFavorites((prev) => {
          if (prev.some((v) => v.id === id)) return prev;
          const next = [...prev];
          next.splice(Math.min(removedIndex, next.length), 0, removed);
          return next;
        });
      }
      setActionError("Failed to delete the verse. It has been restored.");
      removeButtonRefs.current.get(id)?.focus();
    }
  };

  const verseHref = (verse: FavoriteVerse) =>
    `/books/${encodeURIComponent(verse.book)}/${verse.chapter}?verse=${
      verse.verseNumber
    }`;

  const handleVerseClick = (verse: FavoriteVerse) =>
    router.push(verseHref(verse));

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden text-ink">
      <PageBackground />

      <div className="relative z-10 w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 px-6 sm:px-10 lg:px-16 pt-10 pb-20">
        {/* Header */}
        <header className="space-y-6 lg:sticky lg:top-20">
          <h1 className="text-4xl sm:text-6xl font-extrabold text-olive leading-tight">
            Treasured <span className="text-crimson">Verses</span>
          </h1>
          <p className="text-lg sm:text-xl font-light text-taupe max-w-lg">
            A collection of scriptures you have marked as a source of
            inspiration and guidance.
          </p>
        </header>

        {/* Favorites list */}
        <section
          ref={listRef}
          tabIndex={-1}
          aria-label="Favorite verses"
          className="relative w-full p-8 sm:p-10 rounded-3xl shadow-2xl space-y-8
                            bg-gradient-to-br from-parchment/50 to-parchment/30 backdrop-blur-md border border-olive/20
                            max-h-[80vh] overflow-y-auto custom-scrollbar focus:outline-none"
        >
          {status === "loading" || (loading && !isGuest) ? (
            <div
              className="flex flex-col items-center justify-center p-12"
              role="status"
            >
              <Loader2 size={48} className="animate-spin text-gold" />
              <p className="mt-4 text-center text-taupe text-lg font-semibold">
                Loading your cherished verses...
              </p>
            </div>
          ) : isGuest ? (
            <div className="flex flex-col items-center justify-center gap-4 text-center p-12">
              <h2 className="text-3xl font-bold text-olive">
                Sign in to see your favorites
              </h2>
              <p className="text-taupe max-w-sm">
                Your treasured verses are saved to your account. Sign in to
                view and manage them.
              </p>
              <Link
                href="/login"
                className="mt-4 px-8 py-4 bg-crimson text-white font-semibold rounded-full shadow-lg hover:bg-wine transition-all transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
              >
                Sign in
              </Link>
            </div>
          ) : error ? (
            <div
              className="flex flex-col items-center justify-center gap-4 text-center p-12 text-crimson"
              role="alert"
            >
              <XCircle size={48} />
              <p className="text-lg font-semibold">{error}</p>
              <button
                onClick={() => setReloadKey((k) => k + 1)}
                className="mt-2 px-6 py-2 bg-crimson text-white font-semibold rounded-full hover:bg-wine transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
              >
                Retry
              </button>
            </div>
          ) : favorites.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center space-y-6 p-12">
              <h2 className="text-3xl font-bold text-olive">
                Your Sacred Collection Awaits
              </h2>
              <p className="text-taupe max-w-sm">
                Start your journey through the scriptures and save verses you
                love. They will appear here.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 mt-4">
                <Link
                  href="/books/Genesis/1"
                  className="px-8 py-4 bg-crimson text-white font-semibold rounded-full shadow-lg hover:bg-wine transition-all transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                >
                  Open Genesis 1 📖
                </Link>
                <Link
                  href="/books"
                  className="px-8 py-4 border border-olive/40 text-olive font-semibold rounded-full hover:bg-olive/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                >
                  Explore Books
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {actionError && (
                <div
                  className="flex items-center justify-between gap-2 rounded-xl border border-crimson/40 bg-petal/60 px-4 py-2 text-sm text-crimson"
                  role="alert"
                >
                  <span>{actionError}</span>
                  <button
                    onClick={() => setActionError(null)}
                    aria-label="Dismiss error"
                    className="rounded p-1.5 font-bold hover:text-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                  >
                    ✕
                  </button>
                </div>
              )}
              {favorites.map((verse) => (
                <div
                  key={verse.id}
                  className="relative p-6 bg-parchment/80 rounded-2xl shadow-lg border border-olive/20 flex flex-col justify-between 
                             transition-all duration-300 cursor-pointer group hover:shadow-xl hover:border-gold hover:bg-parchment hover:scale-[1.02]"
                  onClick={() => handleVerseClick(verse)}
                >
                  <div
                    className="absolute inset-0 rounded-2xl border-4 border-dashed border-transparent 
                                  group-hover:border-gold/70 transition-all duration-500 ease-out pointer-events-none"
                  />
                  <div>
                    <Link
                      href={verseHref(verse)}
                      className="text-olive font-bold text-xl rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                    >
                      {verse.book} {verse.chapter}:{verse.verseNumber}
                    </Link>
                    <p className="mt-2 text-taupe italic leading-relaxed">
                      &quot;{verse.verseText}&quot;
                    </p>
                    <p className="mt-4 text-gold text-sm font-semibold">
                      <span className="mr-2">Saved:</span>
                      {verse.createdAt.toLocaleDateString("en-US", dateOptions)}
                    </p>
                  </div>
                  {confirmingId === verse.id ? (
                    <div
                      role="group"
                      aria-label={`Confirm removal of ${verse.book} ${verse.chapter}:${verse.verseNumber}`}
                      className="mt-6 flex items-center gap-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-sm text-crimson font-medium">
                        Remove this verse?
                      </span>
                      <button
                        onClick={() => cancelDelete(verse.id)}
                        autoFocus
                        className="px-4 py-2 border border-olive/40 text-olive rounded-full text-sm font-medium hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleDelete(verse.id)}
                        className="px-4 py-2 bg-crimson text-white rounded-full text-sm font-medium hover:bg-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      ref={(el) => {
                        if (el) removeButtonRefs.current.set(verse.id, el);
                        else removeButtonRefs.current.delete(verse.id);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActionError(null);
                        setConfirmingId(verse.id);
                      }}
                      className="mt-6 px-4 py-2 bg-crimson text-white rounded-full hover:bg-wine transition-all flex items-center justify-center gap-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default FavoritesPage;
