"use client";

import React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Heart, FileText } from "lucide-react";
import { motion } from "framer-motion";
import type { Descendant } from "slate";
import type { Verse } from "@/lib/bibleApi";
import type { Note } from "@/lib/backendApi";
import { colors } from "@/lib/themeColors";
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
  onOpen: (verse: Verse) => void;
  onToggleFavorite: (verse: Verse) => void;
  onNoteAction: (verseNumber: number) => void;
  onSaveNote: (verseNumber: number) => void;
  onCancelEdit: () => void;
  onDeleteNote: (noteId: string) => void;
  onDismissSignIn: () => void;
  onNoteContentChange: (content: Descendant[]) => void;
}

function SignInPrompt({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div
      role="alert"
      onClick={(e) => e.stopPropagation()}
      className="mt-2 flex items-center gap-2 rounded-lg border border-gold/50 bg-cream px-2 py-1.5"
    >
      <span className="text-xs text-taupe">Sign in to save</span>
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
        className="ml-auto rounded p-0.5 text-olive hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
      >
        ✕
      </button>
    </div>
  );
}

// Memoized so favorites/notes/selection state changes only re-render the
// cards whose props actually changed. `layout` animation intentionally
// omitted — it forced every card to re-measure on grid reflow.
const VerseCard = React.memo(function VerseCard({
  verse,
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
  onOpen,
  onToggleFavorite,
  onNoteAction,
  onSaveNote,
  onCancelEdit,
  onDeleteNote,
  onDismissSignIn,
  onNoteContentChange,
}: VerseCardProps) {
  const heartTitle = isFav ? "Remove from Favorites" : "Add to Favorites";

  return (
    <motion.div
      id={`verse-${verse.verse_number}`}
      onClick={() => onOpen(verse)}
      whileHover={{ scale: 1.03 }}
      className={`flex flex-col p-4 rounded-xl cursor-pointer shadow border border-olive/30 bg-parchment/60 transition-all duration-300 ${
        isHighlighted ? "bg-petal/70 border-crimson ring-2 ring-crimson/50" : ""
      } ${isFav || verseNotes.length > 0 ? "border-gold shadow-lg" : ""}`}
    >
      <div className="flex justify-between items-start mb-2">
        <span className="font-bold text-crimson">
          {isHighlighted && (
            <span
              aria-hidden="true"
              className="mr-1 inline-block h-2 w-2 rounded-full bg-crimson align-middle"
            />
          )}
          {verse.verse_number}
        </span>

        <div className="flex items-center space-x-2">
          {verseNotes.length > 0 && (
            <div title={`${verseNotes.length} Note(s)`}>
              <FileText
                size={16}
                className="text-gold flex-shrink-0"
                aria-label={`${verseNotes.length} Note(s)`}
              />
            </div>
          )}

          {favoriteLoading ? (
            <Spinner size={5} color={colors.crimson} />
          ) : (
            <motion.div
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
              title={heartTitle}
            >
              <Heart
                size={20}
                stroke={isFav ? colors.crimson : colors.olive}
                fill={isFav ? colors.crimson : "none"}
                className="cursor-pointer transition-colors"
                aria-label={heartTitle}
              />
            </motion.div>
          )}
        </div>
      </div>

      {showFavoriteSignIn && <SignInPrompt onDismiss={onDismissSignIn} />}

      <p>{verse.text}</p>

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
      <div className="mt-4 space-y-2 sm:hidden">
        {verseNotes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            onDelete={onDeleteNote}
            deleteLoading={deleteLoadingId === note.id}
          />
        ))}

        {showNoteSignIn && <SignInPrompt onDismiss={onDismissSignIn} />}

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
      </div>
    </motion.div>
  );
});

export default VerseCard;
