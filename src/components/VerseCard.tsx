"use client";

import React, { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Copy, Heart, Share2, FileText, X } from "lucide-react";
import { motion } from "framer-motion";
import type { Descendant } from "slate";
import type { Verse } from "@/lib/bibleApi";
import type { Note } from "@/lib/backendApi";
import { colors } from "@/lib/themeColors";
import {
  buildVerseUrl,
  copyTextToClipboard,
  formatVerseShareText,
} from "@/lib/verseShare";
import NoteCard from "@/components/NoteCard";
import Spinner from "@/components/Spinner";
import NotePreview from "@/components/NotePreview";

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

export interface VerseCardProps {
  verse: Verse;
  bookName: string;
  chapterNumber: number;
  isFav: boolean;
  isHighlighted: boolean;
  verseNotes: Note[];
  favoriteLoading: boolean;
  deleteLoadingId: string | null;
  saveLoading: boolean;
  isEditingMobile: boolean;
  noteContent: Descendant[];
  showFavoriteSignIn: boolean;
  showNoteSignIn: boolean;
  showAiSignIn: boolean;
  onOpen: (verse: Verse) => void;
  onVerseAiAction: (
    verse: Verse,
    action: "explain_verse" | "cross_references"
  ) => void;
  onToggleFavorite: (verse: Verse) => void;
  onNoteAction: (verseNumber: number) => void;
  onSaveNote: (verseNumber: number) => void;
  onCancelEdit: () => void;
  onDeleteNote: (noteId: string) => void;
  onDismissSignIn: () => void;
  onNoteContentChange: (content: Descendant[]) => void;
}

function SignInPrompt({
  onDismiss,
  message = "Sign in to save",
}: {
  onDismiss: () => void;
  message?: string;
}) {
  return (
    <div
      role="alert"
      onClick={(e) => e.stopPropagation()}
      className="relative z-10 mt-2 flex items-center gap-2 rounded-lg border border-olive/40 bg-parchment px-2 py-1.5"
    >
      <span className="text-xs text-taupe">{message}</span>
      <Link
        href="/login"
        className="rounded text-xs font-semibold text-crimson underline underline-offset-2 hover:text-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
      >
        Sign in
      </Link>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        aria-label="Dismiss sign-in prompt"
        className="ml-auto rounded p-1.5 text-olive hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

// Memoized so favorites/notes/selection state changes only re-render the
// cards whose props actually changed. `layout` animation intentionally
// omitted — it forced every card to re-measure on grid reflow.
const VerseCard = React.memo(function VerseCard({
  verse,
  bookName,
  chapterNumber,
  isFav,
  isHighlighted,
  verseNotes,
  favoriteLoading,
  deleteLoadingId,
  saveLoading,
  isEditingMobile,
  noteContent,
  showFavoriteSignIn,
  showNoteSignIn,
  showAiSignIn,
  onOpen,
  onVerseAiAction,
  onToggleFavorite,
  onNoteAction,
  onSaveNote,
  onCancelEdit,
  onDeleteNote,
  onDismissSignIn,
  onNoteContentChange,
}: VerseCardProps) {
  const heartTitle = isFav ? "Remove from Favorites" : "Add to Favorites";
  const [shareStatus, setShareStatus] = useState<
    "idle" | "copied" | "link-copied" | "failed"
  >("idle");
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = (status: typeof shareStatus) => {
    setShareStatus(status);
    if (shareTimer.current) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => setShareStatus("idle"), 2000);
  };

  const shareText = formatVerseShareText(
    verse.text,
    bookName,
    chapterNumber,
    verse.verse_number
  );
  const verseUrl = buildVerseUrl(bookName, chapterNumber, verse.verse_number);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await copyTextToClipboard(shareText);
    announce(ok ? "copied" : "failed");
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${bookName} ${chapterNumber}:${verse.verse_number}`,
          text: shareText,
          url: verseUrl,
        });
        return;
      } catch (err) {
        // User dismissed the share sheet — not an error.
        if ((err as Error).name === "AbortError") return;
      }
    }
    // No Web Share API (or it failed) → copy the verse link instead.
    const ok = await copyTextToClipboard(verseUrl);
    announce(ok ? "link-copied" : "failed");
  };

  const shareLabel =
    shareStatus === "copied"
      ? "Copied"
      : shareStatus === "link-copied"
        ? "Link copied"
        : shareStatus === "failed"
          ? "Copy failed"
          : null;

  return (
    <motion.div
      id={`verse-${verse.verse_number}`}
      className={`relative flex flex-col p-4 rounded-xl cursor-pointer shadow border border-olive/30 bg-parchment/60 transition-all duration-300 ${
        isHighlighted ? "bg-petal/70 border-crimson ring-2 ring-crimson/50" : ""
      } ${isFav || verseNotes.length > 0 ? "border-olive/60 shadow-md" : ""}`}
    >
      {/* Stretched button: the whole card opens the verse panel for pointer
          users; this gives keyboard/AT users an equivalent, focusable action.
          Interactive children sit at z-10 above it. */}
      <button
        type="button"
        id={`open-verse-${verse.verse_number}`}
        onClick={(e) => {
          e.stopPropagation();
          onOpen(verse);
        }}
        aria-label={`Open ${bookName} ${chapterNumber}:${verse.verse_number} — verse text and notes`}
        className="absolute inset-0 z-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
      />
      <div className="relative z-10 flex justify-between items-start mb-2">
        <span className="font-bold text-crimson">
          {isHighlighted && (
            <span
              aria-hidden="true"
              className="mr-1 inline-block h-2 w-2 rounded-full bg-crimson align-middle"
            />
          )}
          {verse.verse_number}
        </span>

        <div className="flex items-center space-x-1">
          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy ${bookName} ${chapterNumber}:${verse.verse_number}`}
            title="Copy verse"
            className="rounded p-1.5 text-olive hover:text-crimson hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          >
            <Copy size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label={`Share ${bookName} ${chapterNumber}:${verse.verse_number}`}
            title="Share verse"
            className="rounded p-1.5 text-olive hover:text-crimson hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          >
            <Share2 size={15} aria-hidden="true" />
          </button>
          {verseNotes.length > 0 && (
            <div title={`${verseNotes.length} Note(s)`}>
              <FileText
                size={16}
                className="text-olive flex-shrink-0"
                aria-label={`${verseNotes.length} Note(s)`}
              />
            </div>
          )}

          {favoriteLoading ? (
            <Spinner size={5} color={colors.crimson} />
          ) : (
            <motion.button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(verse);
              }}
              whileTap={{ scale: 1.3 }}
              transition={{
                type: "spring",
                stiffness: 500,
                damping: 20,
              }}
              aria-label={heartTitle}
              aria-pressed={isFav}
              className="rounded-full p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
            >
              <Heart
                size={20}
                stroke={isFav ? colors.crimson : colors.olive}
                fill={isFav ? colors.crimson : "none"}
                className="cursor-pointer transition-colors"
                aria-hidden="true"
              />
            </motion.button>
          )}
        </div>
      </div>

      <p role="status" aria-live="polite" className="min-h-4 text-xs text-olive">
        {shareLabel ?? ""}
      </p>

      {showFavoriteSignIn && <SignInPrompt onDismiss={onDismissSignIn} />}

      <p className="font-serif text-lg leading-8 text-ink">{verse.text}</p>

      {/* Inline Note Previews */}
      {verseNotes.length > 0 && (
        <div className="mt-2 space-y-1">
          <NotePreview note={verseNotes[0]} />
          {verseNotes.length > 1 && (
            <span className="text-xs text-olive block pl-2 italic">
              + {verseNotes.length - 1} more note(s)...
            </span>
          )}
        </div>
      )}

      {/* Mobile notes/editor */}
      <div className="relative z-10 mt-4 space-y-2 sm:hidden">
        {verseNotes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            onDelete={onDeleteNote}
            deleteLoading={deleteLoadingId === note.id}
          />
        ))}

        {showNoteSignIn && <SignInPrompt onDismiss={onDismissSignIn} />}
        {showAiSignIn && (
          <SignInPrompt
            onDismiss={onDismissSignIn}
            message="Sign in to use AI study tools"
          />
        )}

        {isEditingMobile ? (
          <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
            <NoteEditor
              initialContent={noteContent}
              onContentChange={onNoteContentChange}
              placeholder="Write your note..."
              loading={saveLoading}
            />
            <div className="flex space-x-2 mt-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCancelEdit();
                }}
                className="px-3 py-1 bg-olive text-white rounded-lg text-sm"
              >
                Cancel
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSaveNote(verse.verse_number);
                }}
                className="px-3 py-1 bg-crimson text-white rounded-lg text-sm"
                disabled={saveLoading}
              >
                {saveLoading ? <Spinner size={4} color="white" /> : "Save"}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onNoteAction(verse.verse_number);
            }}
            className="px-2 py-1 bg-crimson text-white rounded text-sm flex-1 w-full"
          >
            + Add Note
          </button>
        )}

        {/* AI study actions — mobile only; desktop uses the verse panel */}
        <div
          className="flex flex-wrap gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onVerseAiAction(verse, "explain_verse");
            }}
            aria-label={`Explain verse — ${bookName} ${chapterNumber}:${verse.verse_number}`}
            className="min-h-[44px] flex-1 basis-36 rounded-lg border border-olive/30 bg-parchment/70 px-3 py-2 text-sm font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          >
            Explain verse
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onVerseAiAction(verse, "cross_references");
            }}
            aria-label={`Cross-references for ${bookName} ${chapterNumber}:${verse.verse_number}`}
            className="min-h-[44px] flex-1 basis-36 rounded-lg border border-olive/30 bg-parchment/70 px-3 py-2 text-sm font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          >
            Cross-references
          </button>
        </div>
      </div>
    </motion.div>
  );
});

export default VerseCard;
