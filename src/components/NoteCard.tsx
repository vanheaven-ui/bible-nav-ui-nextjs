"use client";

import React, { useEffect, useRef, useState } from "react";
import { Descendant } from "slate";
import Spinner from "./Spinner";
import { Note } from "@/lib/backendApi";
import { formatRelativeTime } from "@/lib/formatDate";
import { getPlainText } from "@/lib/slateUtils";

interface NoteCardProps {
  note: Note;
  onDelete: (id: string) => void;
  deleteLoading?: boolean;
}

const NoteCard: React.FC<NoteCardProps> = ({ note, onDelete, deleteLoading }) => {
  const [confirming, setConfirming] = useState(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  // Move focus into the inline confirm and restore it to the trigger on
  // cancel/Escape so keyboard users never lose their place.
  useEffect(() => {
    if (confirming) cancelButtonRef.current?.focus();
  }, [confirming]);

  useEffect(() => {
    if (!confirming) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfirming(false);
        deleteButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirming]);

  const cancelDelete = () => {
    setConfirming(false);
    deleteButtonRef.current?.focus();
  };

  const confirmDelete = () => {
    setConfirming(false);
    onDelete(note.id);
  };

  return (
    <div className="p-3 border rounded-lg bg-parchment shadow-sm flex justify-between items-start">
      <div>
        <p>{getPlainText(JSON.parse(note.content) as Descendant[])}</p>
        <div className="text-xs text-gray-500 mt-1">
          Created: {formatRelativeTime(note.createdAt)}
          {note.updatedAt && note.updatedAt !== note.createdAt && (
            <> | Updated: {formatRelativeTime(note.updatedAt)}</>
          )}
        </div>
      </div>
      {confirming ? (
        <div
          role="group"
          aria-label="Confirm note deletion"
          className="ml-2 flex items-center gap-2"
        >
          <span className="text-xs text-crimson font-medium">
            Delete this note?
          </span>
          <button
            ref={cancelButtonRef}
            onClick={cancelDelete}
            className="rounded px-2 py-1 text-xs font-semibold text-olive border border-olive/40 hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          >
            Cancel
          </button>
          <button
            onClick={confirmDelete}
            disabled={deleteLoading}
            className="rounded px-2 py-1 text-xs font-semibold text-white bg-crimson hover:bg-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson disabled:opacity-50"
          >
            {deleteLoading ? <Spinner size={4} color="white" /> : "Delete"}
          </button>
        </div>
      ) : (
        <button
          ref={deleteButtonRef}
          onClick={() => setConfirming(true)}
          className="ml-2 rounded px-2 py-1 text-crimson font-medium hover:bg-crimson/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
          disabled={deleteLoading}
          aria-label="Delete note"
        >
          {deleteLoading ? <Spinner size={4} /> : "Delete"}
        </button>
      )}
    </div>
  );
};

export default NoteCard;
