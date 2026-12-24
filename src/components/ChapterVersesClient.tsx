"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSession } from "next-auth/react";
import type { Verse } from "@/lib/bibleApi";
import {
  getFavoriteVerses,
  addFavoriteVerse,
  deleteFavoriteVerse,
  getNotes,
  addNote,
  deleteNote,
  Note,
  FavoriteVerse,
} from "@/lib/backendApi";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, Heart, X } from "lucide-react";
import { Descendant, Element } from "slate";
import { VERSE_HIGHLIGHT_DURATION_MS } from "@/lib/constants";
import { isSlateContentEmpty } from "@/lib/slateUtils";
import NoteCard from "@/components/NoteCard";
import Spinner from "@/components/Spinner";
import VerseCard from "@/components/VerseCard";
import ChapterNav from "@/components/ChapterNav";
import ReadingProgress from "@/components/ReadingProgress";
import { useAiDrawerStore } from "@/store/aiDrawerStore";
import type { ChapterRef } from "@/lib/chapterNav";

// The Slate editor (slate + slate-react) only renders while editing a note —
// keep it out of the chapter page's initial bundle.
const NoteEditor = dynamic(() => import("@/components/NoteEditor"), {
  loading: () => (
    <div
      className="h-40 animate-pulse rounded-lg border border-olive/20 bg-parchment/80"
      role="status"
      aria-label="Loading note editor"
    />
  ),
});

const NO_NOTES: Note[] = [];

// Stable placeholder so non-editing cards keep a memo-stable noteContent prop;
// it is only ever passed to NoteEditor while a card is editing (which then
// receives currentNoteContent instead).
const NO_CONTENT: Descendant[] = [
  { type: "paragraph", children: [{ text: "" }] } as Element,
];

const READING_MODE_KEY = "bible-nav-reading-mode";

// Fresh array each call — Slate may hold onto the content it was given.
const emptyNoteContent = (): Descendant[] => [
  { type: "paragraph", children: [{ text: "" }] } as Element,
];

interface ChapterVersesClientProps {
  bookName: string;
  chapterNumber: number;
  verses: Verse[];
  prevChapter: ChapterRef | null;
  nextChapter: ChapterRef | null;
}

// This component is keyed by book+chapter in the server page, so every
// chapter navigation remounts it: verse-panel/editor/sign-in/highlight state
// resets and the scroll container starts at the top.
const ChapterVersesClient: React.FC<ChapterVersesClientProps> = ({
  bookName,
  chapterNumber,
  verses,
  prevChapter,
  nextChapter,
}) => {
  const { data: session, status } = useSession();
  const setPageContext = useAiDrawerStore((s) => s.setPageContext);
  const requestAction = useAiDrawerStore((s) => s.requestAction);

  const [favorites, setFavorites] = useState<FavoriteVerse[]>([]);
  const [userNotes, setUserNotes] = useState<Note[]>([]);
  const [userDataError, setUserDataError] = useState<string | null>(null);
  const [userDataLoading, setUserDataLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [favoriteLoading, setFavoriteLoading] = useState<number | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  const [selectedVerse, setSelectedVerse] = useState<Verse | null>(null);
  const [notesForVerse, setNotesForVerse] = useState<Note[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [currentNoteContent, setCurrentNoteContent] = useState<Descendant[]>(
    emptyNoteContent
  );
  const [mobileEditingVerse, setMobileEditingVerse] = useState<number | null>(
    null
  );
  const [highlightVerse, setHighlightVerse] = useState<number | null>(null);
  // Reading mode: single-column prose list instead of the verse-card grid.
  // Persisted per-browser; loaded after mount to avoid hydration mismatch.
  const [readingMode, setReadingMode] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(READING_MODE_KEY) === "1") {
        setReadingMode(true);
      }
    } catch {
      // storage unavailable (private mode) — session-only toggle
    }
  }, []);
  const toggleReadingMode = useCallback(() => {
    setReadingMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(READING_MODE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);
  const [signInPrompt, setSignInPrompt] = useState<{
    verse: number;
    action: "favorite" | "note" | "ai";
  } | null>(null);

  const highlightTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userDataRequest = useRef(0);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  // In-flight favorite toggles per verse — blocks double-clicks without
  // changing callback identity (keeps VerseCard memoization intact).
  const favoritePending = useRef(new Set<number>());
  // Latest-value mirrors so handleDeleteNote stays referentially stable.
  const userNotesRef = useRef<Note[]>(userNotes);
  const selectedVerseRef = useRef<Verse | null>(selectedVerse);
  useEffect(() => {
    userNotesRef.current = userNotes;
    selectedVerseRef.current = selectedVerse;
  }, [userNotes, selectedVerse]);

  // Publish book/chapter (+ open verse panel's verse) so the AI drawer's
  // empty state can offer the same context actions. Cleared on unmount.
  useEffect(() => {
    setPageContext({
      book: bookName,
      chapter: chapterNumber,
      verse: selectedVerse?.verse_number,
    });
    return () => setPageContext(null);
  }, [bookName, chapterNumber, selectedVerse?.verse_number, setPageContext]);

  // Move focus to the chapter heading on (re)mount so keyboard/screen-reader
  // users land somewhere sensible after client-side navigation.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  // Favorites/notes load only when a session exists — guests make no
  // authenticated API calls. Verse text arrives via server-rendered props.
  // One automatic retry on 5xx/network failure; manual Retry re-invokes this.
  const loadUserData = useCallback(
    async (attempt = 0) => {
      const requestId = ++userDataRequest.current;
      if (!session) {
        setFavorites([]);
        setUserNotes([]);
        setUserDataError(null);
        return;
      }
      setUserDataLoading(true);
      try {
        const [favsResponse, notesResponse] = await Promise.all([
          getFavoriteVerses({ book: bookName, chapter: chapterNumber }),
          getNotes({ book: bookName, chapter: chapterNumber }),
        ]);
        if (userDataRequest.current !== requestId) return;
        setFavorites(favsResponse?.verses ?? []);
        setUserNotes(notesResponse?.notes ?? []);
        setUserDataError(null);
      } catch (err) {
        console.error(err);
        const status = (err as { status?: number }).status;
        if (attempt === 0 && (status === undefined || status >= 500)) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          if (userDataRequest.current !== requestId) return;
          return loadUserData(1);
        }
        if (userDataRequest.current === requestId) {
          setUserDataError("Couldn't load your notes and favorites.");
        }
      } finally {
        if (userDataRequest.current === requestId) setUserDataLoading(false);
      }
    },
    [bookName, chapterNumber, session]
  );

  useEffect(() => {
    if (status === "loading") return;
    loadUserData();
  }, [status, loadUserData]);

  // Scroll to a verse by number: smooth unless the user prefers reduced
  // motion. Out-of-range/invalid numbers do nothing.
  const scrollToVerseNumber = useCallback((verseNum: number) => {
    if (!Number.isInteger(verseNum)) return;
    const verseEl = document.getElementById(`verse-${verseNum}`);
    if (!verseEl) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    verseEl.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "center",
    });
    setHighlightVerse(verseNum);
    if (highlightTimeout.current) clearTimeout(highlightTimeout.current);
    highlightTimeout.current = setTimeout(
      () => setHighlightVerse(null),
      VERSE_HIGHLIGHT_DURATION_MS
    );
  }, []);

  // Deep links on mount: ?verse=N (search result links). The #verse-N hash is
  // handled by the effect below and wins when both are present.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("verse");
    if (param) scrollToVerseNumber(Number(param));
  }, [scrollToVerseNumber]);

  // Hash anchors: #verse-N, on load and on in-page hashchange.
  useEffect(() => {
    const fromHash = () => {
      const match = window.location.hash.match(/^#verse-(\d+)$/);
      if (match) scrollToVerseNumber(Number(match[1]));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [scrollToVerseNumber]);

  useEffect(
    () => () => {
      if (highlightTimeout.current) clearTimeout(highlightTimeout.current);
    },
    []
  );

  // Index favorites/notes once per data change instead of scanning arrays
  // inside every verse card render.
  const favoriteVerseNumbers = useMemo(
    () => new Set(favorites.map((f) => f.verseNumber)),
    [favorites]
  );
  const notesByVerse = useMemo(() => {
    const map = new Map<number, Note[]>();
    for (const note of userNotes) {
      const list = map.get(note.verse);
      if (list) list.push(note);
      else map.set(note.verse, [note]);
    }
    return map;
  }, [userNotes]);

  // Optimistic toggle: the heart updates immediately, rolls back on failure.
  // A temp id stands in for the server id until the POST resolves.
  const toggleFavorite = useCallback(
    async (verse: Verse) => {
      if (!session) {
        setSignInPrompt({ verse: verse.verse_number, action: "favorite" });
        return;
      }
      const verseNum = verse.verse_number;
      if (favoritePending.current.has(verseNum)) return;
      favoritePending.current.add(verseNum);
      setActionError(null);
      setFavoriteLoading(verseNum);

      const existingFav = favorites.find((f) => f.verseNumber === verseNum);
      const tempId = `optimistic-${verseNum}`;

      if (existingFav) {
        setFavorites((prev) => prev.filter((f) => f.id !== existingFav.id));
      } else {
        setFavorites((prev) => [
          ...prev,
          {
            id: tempId,
            book: bookName,
            chapter: chapterNumber,
            verseNumber: verseNum,
            verseText: verse.text,
            createdAt: new Date(),
          },
        ]);
      }

      try {
        if (existingFav) {
          await deleteFavoriteVerse(existingFav.id);
        } else {
          const newFav = await addFavoriteVerse({
            book: bookName,
            chapter: chapterNumber,
            verseNumber: verseNum,
            verseText: verse.text,
          });
          setFavorites((prev) =>
            prev.map((f) => (f.id === tempId ? newFav : f))
          );
        }
      } catch (err) {
        console.error("Failed to toggle favorite:", err);
        if (existingFav) {
          setFavorites((prev) =>
            prev.some((f) => f.id === existingFav.id)
              ? prev
              : [...prev, existingFav]
          );
        } else {
          setFavorites((prev) => prev.filter((f) => f.id !== tempId));
        }
        setActionError("Couldn't update favorite. Try again.");
      } finally {
        favoritePending.current.delete(verseNum);
        setFavoriteLoading(null);
      }
    },
    [favorites, bookName, chapterNumber, session]
  );

  const openVersePanel = useCallback(
    (verse: Verse) => {
      setSelectedVerse(verse);
      setNotesForVerse(notesByVerse.get(verse.verse_number) ?? []);
      setIsEditing(false);
      setCurrentNoteContent(emptyNoteContent());
      setMobileEditingVerse(null);
    },
    [notesByVerse]
  );

  const closeVersePanel = useCallback(() => {
    const verseNum = selectedVerseRef.current?.verse_number;
    setSelectedVerse(null);
    // Return focus to the card's open button so keyboard users don't lose
    // their place when the panel unmounts.
    if (verseNum != null) {
      requestAnimationFrame(() =>
        document
          .getElementById(`open-verse-${verseNum}`)
          ?.focus()
      );
    }
  }, []);

  const handleMobileNoteAction = useCallback(
    (verseNumber: number) => {
      if (!session) {
        setSignInPrompt({ verse: verseNumber, action: "note" });
        return;
      }
      setMobileEditingVerse(verseNumber);
      setSelectedVerse(null);
    },
    [session]
  );

  const handleCancelMobileEdit = useCallback(() => {
    setMobileEditingVerse(null);
    setCurrentNoteContent(emptyNoteContent());
  }, []);

  const dismissSignIn = useCallback(() => setSignInPrompt(null), []);

  // Verse-level AI actions (mobile card buttons + desktop verse panel).
  // Guests get the inline sign-in prompt instead of a 401 error.
  const handleVerseAiAction = useCallback(
    (verse: Verse, action: "explain_verse" | "cross_references") => {
      if (!session) {
        setSignInPrompt({ verse: verse.verse_number, action: "ai" });
        return;
      }
      requestAction({
        action,
        book: bookName,
        chapter: chapterNumber,
        verse: verse.verse_number,
      });
    },
    [session, bookName, chapterNumber, requestAction]
  );

  const handleSaveNote = useCallback(
    async (verseNumber?: number) => {
      if (!session) {
        setSignInPrompt({
          verse: verseNumber ?? selectedVerse?.verse_number ?? 0,
          action: "note",
        });
        return;
      }
      const verse = verseNumber
        ? verses.find((v) => v.verse_number === verseNumber)
        : selectedVerse;
      if (!verse) return;

      if (isSlateContentEmpty(currentNoteContent)) {
        setActionError("Note is empty — add some text first.");
        return;
      }

      try {
        setActionError(null);
        setSaveLoading(true);
        const newNote = await addNote({
          book: bookName,
          chapter: chapterNumber,
          verse: verse.verse_number,
          content: JSON.stringify(currentNoteContent),
        });
        setUserNotes((prev) => [...prev, newNote]);

        if (verseNumber) {
          setMobileEditingVerse(null);
        } else {
          setNotesForVerse((prev) => [...prev, newNote]);
          setIsEditing(false);
        }

        setCurrentNoteContent(emptyNoteContent());
      } catch (err) {
        console.error(err);
        setActionError("Failed to save note. Try again.");
      } finally {
        setSaveLoading(false);
      }
    },
    [currentNoteContent, selectedVerse, verses, bookName, chapterNumber, session]
  );

  // Optimistic delete: the note disappears immediately and is restored on
  // failure. Confirm happens inside NoteCard (inline, Escape-cancelable).
  const handleDeleteNote = useCallback(async (noteId: string) => {
    const removedNote = userNotesRef.current.find((n) => n.id === noteId);
    const wasInPanel =
      !!removedNote &&
      !!selectedVerseRef.current &&
      removedNote.verse === selectedVerseRef.current.verse_number;
    setUserNotes((prev) => prev.filter((n) => n.id !== noteId));
    setNotesForVerse((prev) => prev.filter((n) => n.id !== noteId));
    setActionError(null);
    setDeleteLoading(noteId);
    try {
      await deleteNote(noteId);
    } catch (err) {
      console.error(err);
      if (removedNote) {
        setUserNotes((prev) =>
          prev.some((n) => n.id === noteId) ? prev : [...prev, removedNote]
        );
        if (wasInPanel) {
          setNotesForVerse((prev) =>
            prev.some((n) => n.id === noteId) ? prev : [...prev, removedNote]
          );
        }
      }
      setActionError("Failed to delete note. Try again.");
    } finally {
      setDeleteLoading(null);
    }
  }, []);

  // Move focus into the verse panel when it opens (keyboard/AT users);
  // Escape closes it. Close returns focus via closeVersePanel.
  const panelCloseRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!selectedVerse) return;
    panelCloseRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeVersePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedVerse, closeVersePanel]);

  // Inline sign-in prompt shown next to the control the guest tried to use.
  const renderSignInPrompt = (
    verseNumber: number,
    action: "favorite" | "note" | "ai"
  ) =>
    signInPrompt?.verse === verseNumber &&
    signInPrompt.action === action &&
    !session ? (
      <div
        role="alert"
        onClick={(e) => e.stopPropagation()}
        className="mt-2 flex items-center gap-2 rounded-lg border border-olive/40 bg-parchment px-2 py-1.5"
      >
        <span className="text-xs text-taupe">
          {action === "ai" ? "Sign in to use AI study tools" : "Sign in to save"}
        </span>
        <Link
          href="/login"
          className="rounded text-xs font-semibold text-crimson underline underline-offset-2 hover:text-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
        >
          Sign in
        </Link>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setSignInPrompt(null);
          }}
          aria-label="Dismiss sign-in prompt"
          className="ml-auto rounded p-1.5 text-olive hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    ) : null;

  // Height = viewport minus layout chrome: fixed header (--header-h +
  // --header-gap), bottom FAB zone (--chrome-bottom) and footer (h-16), so
  // the verse list scrolls internally with no double scrollbar. Values come
  // from globals.css so spacing changes can't desync this calc.
  return (
    <div className="relative flex h-[calc(100dvh-var(--header-h)-var(--header-gap)-var(--chrome-bottom)-4rem)] shrink-0 text-taupe">
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/parchment-bg.webp')" }}
      />
      <div className="absolute inset-0 -z-10 bg-parchment/85" />

      <ReadingProgress scrollRef={scrollContainerRef} />
      <div className="flex h-full w-full min-h-0">
        {/* Left: Verse cards */}
        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 overflow-y-auto"
        >
          {/* pt-10 keeps the heading below the floating BackButton chip
              (which ends ~40px under the header). */}
          <div className="sticky top-0 z-10 bg-parchment/95 px-6 pb-6 pt-10 border-b border-olive/20">
            <div className="flex items-start justify-between gap-4">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="font-serif text-3xl sm:text-4xl font-extrabold text-olive focus:outline-none"
              >
                {bookName} {chapterNumber}
              </h1>
              <div className="mt-1 flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={toggleReadingMode}
                  aria-pressed={readingMode}
                  className="rounded-full border border-olive/30 bg-parchment/70 px-3 py-1.5 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                >
                  {readingMode ? "Card view" : "Reading mode"}
                </button>
                {session && (
                  <button
                    type="button"
                    onClick={() =>
                      requestAction({
                        action: "summarize_notes",
                        book: bookName,
                        chapter: chapterNumber,
                      })
                    }
                    className="rounded-full border border-olive/30 bg-parchment/70 px-3 py-1.5 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                  >
                    Summarize my notes
                  </button>
                )}
              </div>
            </div>
            {actionError && (
              <div className="mt-2 flex items-center gap-2 text-sm" role="alert">
                <span className="text-crimson">{actionError}</span>
                <button
                  onClick={() => setActionError(null)}
                  aria-label="Dismiss error"
                  className="rounded p-1.5 text-olive hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            )}
            {userDataError && (
              <div className="mt-2 flex items-center gap-2 text-sm" role="alert">
                <span className="text-crimson">{userDataError}</span>
                <button
                  onClick={() => loadUserData()}
                  disabled={userDataLoading}
                  className="rounded border border-olive/40 px-2 py-0.5 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson disabled:opacity-50"
                >
                  {userDataLoading ? "Retrying…" : "Retry"}
                </button>
              </div>
            )}
          </div>

          <div className="p-6 pb-24">
            <div className="mb-4">
              <ChapterNav prev={prevChapter} next={nextChapter} />
            </div>
            {verses.length === 0 ? (
              <p className="text-crimson">No verses found for this chapter.</p>
            ) : readingMode ? (
              /* Reading mode: one continuous prose column — verse number as
                 marginalia, serif text, favorite/note markers inline. */
              <div className="mx-auto max-w-2xl divide-y divide-olive/10">
                {verses.map((verse) => {
                  const isFav = favoriteVerseNumbers.has(verse.verse_number);
                  const noteCount =
                    notesByVerse.get(verse.verse_number)?.length ?? 0;
                  return (
                    <button
                      key={verse.verse_number}
                      type="button"
                      onClick={() => openVersePanel(verse)}
                      aria-label={`Open ${bookName} ${chapterNumber}:${verse.verse_number}${
                        isFav ? " — favorite" : ""
                      }${noteCount > 0 ? " — has notes" : ""}`}
                      className="group flex w-full items-baseline gap-4 rounded-lg px-2 py-4 text-left hover:bg-parchment/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                    >
                      <sup className="w-8 shrink-0 text-right font-serif font-bold text-crimson">
                        {verse.verse_number}
                      </sup>
                      <span className="font-serif text-lg leading-8 text-ink">
                        {verse.text}
                      </span>
                      <span className="ml-auto flex shrink-0 items-center gap-1.5 self-center">
                        {isFav && (
                          <Heart
                            size={14}
                            className="text-crimson"
                            aria-hidden="true"
                          />
                        )}
                        {noteCount > 0 && (
                          <FileText
                            size={14}
                            className="text-olive"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                className={`grid gap-4 auto-rows-max transition-all duration-500 ${
                  selectedVerse
                    ? "grid-cols-1 max-w-md mx-auto"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                }`}
              >
                {verses.map((verse) => (
                  <VerseCard
                    key={verse.verse_number}
                    verse={verse}
                    bookName={bookName}
                    chapterNumber={chapterNumber}
                    isFav={favoriteVerseNumbers.has(verse.verse_number)}
                    isHighlighted={highlightVerse === verse.verse_number}
                    verseNotes={
                      notesByVerse.get(verse.verse_number) ?? NO_NOTES
                    }
                    favoriteLoading={favoriteLoading === verse.verse_number}
                    deleteLoadingId={deleteLoading}
                    saveLoading={saveLoading}
                    isEditingMobile={mobileEditingVerse === verse.verse_number}
                    noteContent={
                      mobileEditingVerse === verse.verse_number
                        ? currentNoteContent
                        : NO_CONTENT
                    }
                    showFavoriteSignIn={
                      signInPrompt?.verse === verse.verse_number &&
                      signInPrompt.action === "favorite" &&
                      !session
                    }
                    showNoteSignIn={
                      signInPrompt?.verse === verse.verse_number &&
                      signInPrompt.action === "note" &&
                      !session
                    }
                    showAiSignIn={
                      signInPrompt?.verse === verse.verse_number &&
                      signInPrompt.action === "ai" &&
                      !session
                    }
                    onOpen={openVersePanel}
                    onVerseAiAction={handleVerseAiAction}
                    onToggleFavorite={toggleFavorite}
                    onNoteAction={handleMobileNoteAction}
                    onSaveNote={handleSaveNote}
                    onCancelEdit={handleCancelMobileEdit}
                    onDeleteNote={handleDeleteNote}
                    onDismissSignIn={dismissSignIn}
                    onNoteContentChange={setCurrentNoteContent}
                  />
                ))}
              </div>
            )}
            <div className="mt-4">
              <ChapterNav prev={prevChapter} next={nextChapter} />
            </div>
          </div>
        </div>

        {/* Right: Desktop verse panel */}
        <AnimatePresence>
          {selectedVerse && (
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.3 }}
              className="hidden sm:flex w-1/2 bg-parchment/95 border-l border-olive/20 shadow-xl flex-col self-stretch sticky top-0 overflow-y-auto"
              role="dialog"
              aria-label={`${bookName} ${chapterNumber}:${selectedVerse.verse_number} — verse notes`}
            >
              <div className="flex-1 overflow-y-auto">
                <div className="p-4 flex justify-between items-center border-b border-olive/20 bg-parchment sticky top-0 z-10">
                  <h2 className="text-lg sm:text-xl font-semibold">
                    {bookName} {chapterNumber}:{selectedVerse.verse_number}
                  </h2>
                  <button
                    ref={panelCloseRef}
                    onClick={closeVersePanel}
                    aria-label="Close verse panel"
                    className="rounded p-1.5 text-olive hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                  >
                  <X size={14} aria-hidden="true" />
                  </button>
                </div>

                <div className="p-4 border-b border-olive/20 bg-parchment">
                  <p className="font-serif text-lg leading-8 text-ink">
                    {selectedVerse.text}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleVerseAiAction(selectedVerse, "explain_verse")
                      }
                      aria-label={`Explain ${bookName} ${chapterNumber}:${selectedVerse.verse_number} with AI`}
                      className="rounded-full border border-olive/30 bg-parchment/70 px-3 py-1 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                    >
                      Explain {bookName} {chapterNumber}:
                      {selectedVerse.verse_number}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleVerseAiAction(selectedVerse, "cross_references")
                      }
                      aria-label={`Find cross-references for ${bookName} ${chapterNumber}:${selectedVerse.verse_number}`}
                      className="rounded-full border border-olive/30 bg-parchment/70 px-3 py-1 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                    >
                      Cross-references
                    </button>
                  </div>
                  {renderSignInPrompt(selectedVerse.verse_number, "ai")}
                </div>

                <div className="p-4 space-y-3">
                  {notesForVerse.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      onDelete={handleDeleteNote}
                      deleteLoading={deleteLoading === note.id}
                    />
                  ))}

                  {renderSignInPrompt(selectedVerse.verse_number, "note")}

                  {isEditing ? (
                    <div className="space-y-2">
                      <NoteEditor
                        initialContent={currentNoteContent}
                        onContentChange={setCurrentNoteContent}
                        placeholder="Write your note..."
                        loading={saveLoading}
                      />
                      <div className="flex space-x-2 mt-1">
                        <button
                          onClick={() => {
                            setIsEditing(false);
                            setCurrentNoteContent(emptyNoteContent());
                          }}
                          className="px-3 py-1 bg-olive text-white rounded-lg text-sm"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveNote()}
                          className="px-3 py-1 bg-crimson text-white rounded-lg text-sm"
                          disabled={saveLoading}
                        >
                          {saveLoading ? (
                            <Spinner size={4} color="white" />
                          ) : (
                            "Save"
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        if (!session) {
                          setSignInPrompt({
                            verse: selectedVerse.verse_number,
                            action: "note",
                          });
                          return;
                        }
                        setIsEditing(true);
                      }}
                      className="px-3 py-1 bg-crimson text-white rounded-lg text-sm w-full"
                    >
                      + Add Note
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ChapterVersesClient;
