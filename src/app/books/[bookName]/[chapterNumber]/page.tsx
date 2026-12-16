"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { fetchBibleChapter, Verse } from "@/lib/bibleApi";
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
import { Heart, FileText } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Descendant, Element, Text } from "slate";
import { VERSE_HIGHLIGHT_DURATION_MS } from "@/lib/constants";
import NoteEditor from "@/components/NoteEditor";
import NoteCard from "@/components/NoteCard";
import Spinner from "@/components/Spinner";
import NotePreview from "@/components/NotePreview";

interface BibleChapter {
  chapter: number;
  verses: Verse[];
}

const ChapterVersesPage: React.FC = () => {
  const params = useParams();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();

  const bookNameParam = Array.isArray(params.bookName)
    ? params.bookName[0]
    : params.bookName;
  const chapterNumberParam = Array.isArray(params.chapterNumber)
    ? params.chapterNumber[0]
    : params.chapterNumber;

  const decodedBookName = bookNameParam
    ? decodeURIComponent(bookNameParam as string)
    : "";
  const chapterNum = chapterNumberParam ? Number(chapterNumberParam) : 0;

  const scrollToVerseParam = searchParams?.get("verse");

  const [chapter, setChapter] = useState<BibleChapter | null>(null);
  const [favorites, setFavorites] = useState<FavoriteVerse[]>([]);
  const [userNotes, setUserNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [favoriteLoading, setFavoriteLoading] = useState<number | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  const [selectedVerse, setSelectedVerse] = useState<Verse | null>(null);
  const [notesForVerse, setNotesForVerse] = useState<Note[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [currentNoteContent, setCurrentNoteContent] = useState<Descendant[]>([
    { type: "paragraph", children: [{ text: "" }] } as Element,
  ]);
  const [mobileEditingVerse, setMobileEditingVerse] = useState<number | null>(
    null
  );
  const [highlightVerse, setHighlightVerse] = useState<number | null>(null);
  const [signInPrompt, setSignInPrompt] = useState<{
    verse: number;
    action: "favorite" | "note";
  } | null>(null);

  const verseRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Load chapter for everyone; favorites/notes only when a session exists.
  // Guests wait only for the session check ("loading"), never for auth.
  useEffect(() => {
    if (status === "loading") return;

    const loadData = async () => {
      setLoading(true);
      setError(null);

      try {
        const chapterPromise = fetchBibleChapter(decodedBookName, chapterNum);

        let favs: FavoriteVerse[] = [];
        let notes: Note[] = [];

        if (session) {
          // fetch favorites and notes only if user is logged in
          const [favsResponse, notesResponse] = await Promise.all([
            getFavoriteVerses({ book: decodedBookName, chapter: chapterNum }),
            getNotes({ book: decodedBookName, chapter: chapterNum }),
          ]);

          favs = favsResponse?.verses ?? [];
          notes = notesResponse?.notes ?? [];
        }

        const bibleChapter = await chapterPromise;

        if (bibleChapter) {
          setChapter({
            chapter: bibleChapter.chapter,
            verses: bibleChapter.verses.map((v) => ({
              verse_number: v.verse,
              text: v.text,
            })),
          });
        } else {
          setError("Chapter not found.");
        }

        setFavorites(favs);
        setUserNotes(notes);
      } catch (err) {
        console.error(err);
        setError("Failed to load chapter or user data.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [decodedBookName, chapterNum, session, status]);

  // Scroll to verse if "verse" param exists
  useEffect(() => {
    if (scrollToVerseParam && chapter && verseRefs.current) {
      const verseNum = Number(scrollToVerseParam);
      const verseEl = verseRefs.current[verseNum];
      if (verseEl) {
        verseEl.scrollIntoView({ behavior: "smooth", block: "center" });
        setHighlightVerse(verseNum);
        setTimeout(() => setHighlightVerse(null), VERSE_HIGHLIGHT_DURATION_MS);
      }
    }
  }, [scrollToVerseParam, chapter]);

  const toggleFavorite = useCallback(
    async (verse: Verse) => {
      if (!session) {
        setSignInPrompt({ verse: verse.verse_number, action: "favorite" });
        return;
      }
      setFavoriteLoading(verse.verse_number);

      const existingFav = favorites.find(
        (f) =>
          f.book === decodedBookName &&
          f.chapter === chapterNum &&
          f.verseNumber === verse.verse_number
      );

      try {
        if (existingFav) {
          await deleteFavoriteVerse(existingFav.id);
          setFavorites((prev) => prev.filter((f) => f.id !== existingFav.id));
        } else {
          const newFav = await addFavoriteVerse({
            book: decodedBookName,
            chapter: chapterNum,
            verseNumber: verse.verse_number,
            verseText: verse.text,
          });
          setFavorites((prev) => [...prev, newFav]);
        }
      } catch (err) {
        console.error("Failed to toggle favorite:", err);
        alert("Failed to update favorite.");
      } finally {
        setFavoriteLoading(null);
      }
    },
    [favorites, decodedBookName, chapterNum, session]
  );

  const openVersePanel = useCallback(
    (verse: Verse) => {
      setSelectedVerse(verse);
      const notes = userNotes.filter(
        (n) =>
          n.book === decodedBookName &&
          n.chapter === chapterNum &&
          n.verse === verse.verse_number
      );
      setNotesForVerse(notes);
      setIsEditing(false);
      setCurrentNoteContent([{ type: "paragraph", children: [{ text: "" }] }]);
      setMobileEditingVerse(null);
    },
    [userNotes, decodedBookName, chapterNum]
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
        ? chapter?.verses.find((v) => v.verse_number === verseNumber)
        : selectedVerse;
      if (!verse) return;

      if (
        currentNoteContent.length === 1 &&
        (currentNoteContent[0] as Element).children.length > 0 &&
        ((currentNoteContent[0] as Element).children[0] as unknown as Text)
          .text === ""
      ) {
        return alert("Note is empty.");
      }

      try {
        setSaveLoading(true);
        const newNote = await addNote({
          book: decodedBookName,
          chapter: chapterNum,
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

        setCurrentNoteContent([
          { type: "paragraph", children: [{ text: "" }] },
        ]);
      } catch (err) {
        console.error(err);
        alert("Failed to save note.");
      } finally {
        setSaveLoading(false);
      }
    },
    [currentNoteContent, selectedVerse, chapter, decodedBookName, chapterNum, session]
  );

  const handleDeleteNote = useCallback(async (noteId: string) => {
    if (!window.confirm("Delete this note?")) return;
    try {
      setDeleteLoading(noteId);
      await deleteNote(noteId);
      setUserNotes((prev) => prev.filter((n) => n.id !== noteId));
      setNotesForVerse((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err) {
      console.error(err);
      alert("Failed to delete note.");
    } finally {
      setDeleteLoading(null);
    }
  }, []);

  // Inline sign-in prompt shown next to the control the guest tried to use.
  const renderSignInPrompt = (
    verseNumber: number,
    action: "favorite" | "note"
  ) =>
    signInPrompt?.verse === verseNumber &&
    signInPrompt.action === action &&
    !session ? (
      <div
        role="alert"
        onClick={(e) => e.stopPropagation()}
        className="mt-2 flex items-center gap-2 rounded-lg border border-[#d4af37]/50 bg-[#fdf6e3] px-2 py-1.5"
      >
        <span className="text-xs text-[#495057]">Sign in to save</span>
        <Link
          href="/login"
          className="rounded text-xs font-semibold text-[#a4161a] underline underline-offset-2 hover:text-[#822121] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#a4161a]"
        >
          Sign in
        </Link>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setSignInPrompt(null);
          }}
          aria-label="Dismiss sign-in prompt"
          className="ml-auto rounded p-0.5 text-[#6b705c] hover:text-[#a4161a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#a4161a]"
        >
          ✕
        </button>
      </div>
    ) : null;

  return (
    <div className="relative min-h-screen flex text-[#495057]">
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/parchment-bg.png')" }}
      />
      <div className="absolute inset-0 -z-10 bg-[#f9f5e7]/85" />

      <div className="flex w-full h-screen">
        {/* Left: Verse cards */}
        <div className="flex-1 overflow-y-auto h-screen">
          <div className="sticky top-0 z-10 bg-[#f9f5e7]/95 p-6 border-b border-[#6b705c]/20">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#6b705c]">
              {decodedBookName} {chapterNum}
            </h1>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="flex justify-center my-12">
                <Spinner size={10} color="#a4161a" />
              </div>
            ) : error ? (
              <p className="text-[#a4161a]">{error}</p>
            ) : (
              <div
                className={`grid gap-4 auto-rows-max transition-all duration-500 ${
                  selectedVerse
                    ? "grid-cols-1 max-w-md mx-auto"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                }`}
              >
                {chapter?.verses.map((verse) => {
                  const isFav = favorites.some(
                    (f) =>
                      f.book === decodedBookName &&
                      f.chapter === chapterNum &&
                      f.verseNumber === verse.verse_number
                  );

                  const verseNotes = userNotes.filter(
                    (n) =>
                      n.book === decodedBookName &&
                      n.chapter === chapterNum &&
                      n.verse === verse.verse_number
                  );

                  const heartTitle = isFav
                    ? "Remove from Favorites"
                    : "Add to Favorites";

                  return (
                    <motion.div
                      key={verse.verse_number}
                      ref={(el: HTMLDivElement | null) => {
                        verseRefs.current[verse.verse_number] = el;
                      }}
                      onClick={() => openVersePanel(verse)}
                      layout
                      whileHover={{ scale: 1.03 }}
                      className={`flex flex-col p-4 rounded-xl cursor-pointer shadow border border-[#6b705c]/30 bg-[#f9f5e7]/60 transition-all duration-300 ${
                        highlightVerse === verse.verse_number
                          ? "bg-[#ffe6e6]/70 border-[#a4161a] ring-2 ring-[#a4161a]/50"
                          : ""
                      } ${
                        isFav || verseNotes.length > 0
                          ? "border-[#d4af37] shadow-lg"
                          : ""
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-bold text-[#a4161a]">
                          {verse.verse_number}
                        </span>

                        <div className="flex items-center space-x-2">
                          {verseNotes.length > 0 && (
                            <div title={`${verseNotes.length} Note(s)`}>
                              <FileText
                                size={16}
                                className="text-[#d4af37] flex-shrink-0"
                                aria-label={`${verseNotes.length} Note(s)`}
                              />
                            </div>
                          )}

                          {favoriteLoading === verse.verse_number ? (
                            <Spinner size={5} color="#a4161a" />
                          ) : (
                            <motion.div
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavorite(verse);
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
                                stroke={isFav ? "#a4161a" : "#6b705c"}
                                fill={isFav ? "#a4161a" : "none"}
                                className="cursor-pointer transition-colors"
                                aria-label={heartTitle}
                              />
                            </motion.div>
                          )}
                        </div>
                      </div>

                      {renderSignInPrompt(verse.verse_number, "favorite")}

                      <p>{verse.text}</p>

                      {/* Inline Note Previews */}
                      {verseNotes.length > 0 && (
                        <div className="mt-2 space-y-1">
                          <NotePreview note={verseNotes[0]} />
                          {verseNotes.length > 1 && (
                            <span className="text-xs text-[#6b705c] block pl-2 italic">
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
                            onDelete={handleDeleteNote}
                            deleteLoading={deleteLoading === note.id}
                          />
                        ))}

                        {renderSignInPrompt(verse.verse_number, "note")}

                        {mobileEditingVerse === verse.verse_number ? (
                          <div
                            className="space-y-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <NoteEditor
                              initialContent={currentNoteContent}
                              onContentChange={setCurrentNoteContent}
                              placeholder="Write your note..."
                              loading={saveLoading}
                            />
                            <div className="flex space-x-2 mt-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMobileEditingVerse(null);
                                  setCurrentNoteContent([
                                    {
                                      type: "paragraph",
                                      children: [{ text: "" }],
                                    },
                                  ]);
                                }}
                                className="px-3 py-1 bg-[#6b705c] text-white rounded-lg text-sm"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSaveNote(verse.verse_number);
                                }}
                                className="px-3 py-1 bg-[#a4161a] text-white rounded-lg text-sm"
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
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!session) {
                                setSignInPrompt({
                                  verse: verse.verse_number,
                                  action: "note",
                                });
                                return;
                              }
                              setMobileEditingVerse(verse.verse_number);
                              setSelectedVerse(null);
                            }}
                            className="px-2 py-1 bg-[#a4161a] text-white rounded text-sm flex-1 w-full"
                          >
                            + Add Note
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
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
              className="hidden sm:flex w-1/2 bg-[#fdf6e3]/95 border-l border-[#d4af37]/30 shadow-xl flex-col h-screen sticky top-0"
            >
              <div className="flex-1 overflow-y-auto">
                <div className="p-4 flex justify-between items-center border-b border-[#6b705c]/20 bg-[#fdf6e3] sticky top-0 z-10">
                  <h2 className="text-lg sm:text-xl font-semibold">
                    {decodedBookName} {chapterNum}:{selectedVerse.verse_number}
                  </h2>
                  <button onClick={() => setSelectedVerse(null)}>✕</button>
                </div>

                <div className="p-4 border-b border-[#6b705c]/20 bg-[#fdf6e3]">
                  <p className="text-[#495057]">{selectedVerse.text}</p>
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
                            setCurrentNoteContent([
                              { type: "paragraph", children: [{ text: "" }] },
                            ]);
                          }}
                          className="px-3 py-1 bg-[#6b705c] text-white rounded-lg text-sm"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveNote()}
                          className="px-3 py-1 bg-[#a4161a] text-white rounded-lg text-sm"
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
                      className="px-3 py-1 bg-[#a4161a] text-white rounded-lg text-sm w-full"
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

export default ChapterVersesPage;
