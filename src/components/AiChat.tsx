"use client";

import React, { useState, useRef, useEffect, useCallback, FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, History, Plus, Sparkles, Square, Trash2 } from "lucide-react";
import { linkifyBibleReferences } from "@/lib/bibleApi";
import {
  AiRequestError,
  deleteAiConversation,
  getAiConversation,
  listAiConversations,
  streamAiChat,
  streamAiAction,
  truncateAfterLastUser,
  type AiActionRequest,
  type AiChatMessage,
  type AiConversationSummary,
  type StreamOptions,
} from "@/lib/aiStream";
import { useAiDrawerStore } from "@/store/aiDrawerStore";

interface ChatEntry extends AiChatMessage {
  id: number;
}

const MAX_TRANSCRIPT_MESSAGES = 12;
const SCROLL_THRESHOLD_PX = 80;

function actionChipLabel(req: AiActionRequest): string {
  const ref = req.verse
    ? `${req.book} ${req.chapter}:${req.verse}`
    : `${req.book} ${req.chapter}`;
  switch (req.action) {
    case "explain_verse":
      return `Explain: ${ref}`;
    case "cross_references":
      return `Cross-references: ${ref}`;
    case "summarize_notes":
      return `Notes summary: ${ref}`;
  }
}

const AiChat: React.FC = () => {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "streaming">("idle");
  const [error, setError] = useState<{
    message: string;
    retryAfterSeconds?: number;
  } | null>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [chip, setChip] = useState<string | null>(null);
  const [truncatedNotes, setTruncatedNotes] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  // History panel (signed-in users only)
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<AiConversationSummary[] | null>(null);
  const [historyStatus, setHistoryStatus] = useState<"idle" | "loading" | "error">("idle");
  const [historyNextCursor, setHistoryNextCursor] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const actionRequest = useAiDrawerStore((s) => s.actionRequest);
  const clearActionRequest = useAiDrawerStore((s) => s.clearActionRequest);
  const pageContext = useAiDrawerStore((s) => s.pageContext);
  const requestAction = useAiDrawerStore((s) => s.requestAction);
  const { status: sessionStatus } = useSession();

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const nextIdRef = useRef(1);
  const busy = status !== "idle";

  // Abort any in-flight stream when the drawer unmounts/closes.
  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  // Auto-scroll only while the user is already near the bottom, so streaming
  // tokens never fight a manual scroll position.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, status]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_THRESHOLD_PX;
  };

  // Runs one streamed request: appends an empty assistant bubble, streams
  // tokens/meta into it, and handles abort/error states uniformly.
  const streamRequest = useCallback(
    async (send: (options: StreamOptions) => Promise<void>) => {
      const assistantId = nextIdRef.current++;
      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", content: "" },
      ]);
      setError(null);
      setStatus("sending");

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await send({
          signal: controller.signal,
          onToken: (text) => {
            setStatus("streaming");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + text } : m
              )
            );
          },
          onMeta: (meta) => {
            if (meta.truncatedNotes) setTruncatedNotes(true);
          },
          onDone: (info) => {
            if (info.conversationId) setConversationId(info.conversationId);
          },
        });
        setStatus("idle");
      } catch (err) {
        // Drop the assistant bubble if nothing was streamed for it.
        setMessages((prev) =>
          prev.filter((m) => m.id !== assistantId || m.content.length > 0)
        );
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          setStatus("idle");
        } else if (err instanceof AiRequestError) {
          setError({
            message: err.message,
            retryAfterSeconds: err.retryAfterSeconds,
          });
          setStatus("idle");
        } else {
          setError({
            message: "Could not retrieve an answer. Please try again.",
          });
          setStatus("idle");
        }
      } finally {
        abortRef.current = null;
      }
    },
    []
  );

  // Context-aware action requested from a verse panel / chapter header /
  // drawer empty state: opens the chip and streams the server-built answer.
  // If a stream is already running the request waits until it finishes.
  useEffect(() => {
    if (!actionRequest || busy) return;
    clearActionRequest();
    setChip(actionChipLabel(actionRequest));
    setTruncatedNotes(false);
    void streamRequest((options) =>
      streamAiAction(actionRequest, options, conversationId ?? undefined)
    );
  }, [actionRequest, busy, clearActionRequest, streamRequest, conversationId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    setInput("");
    const userEntry: ChatEntry = {
      id: nextIdRef.current++,
      role: "user",
      content: text,
    };
    const history: AiChatMessage[] = [
      ...messages.map(({ role, content }) => ({ role, content })),
      { role: "user", content: text },
    ];
    setMessages((prev) => [...prev, userEntry]);
    await streamRequest((options) =>
      streamAiChat(history.slice(-MAX_TRANSCRIPT_MESSAGES), options, conversationId ?? undefined)
    );
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const retry = () => {
    if (busy) return;
    // Re-answer the last user message. Drop any truncated assistant reply so
    // it is neither resent as context nor left beside the new answer.
    const kept = truncateAfterLastUser(messages);
    if (kept.length === 0) return;
    setMessages(kept);
    const history = kept.map(({ role, content }) => ({ role, content }));
    void streamRequest((options) =>
      streamAiChat(history.slice(-MAX_TRANSCRIPT_MESSAGES), options, conversationId ?? undefined)
    );
  };

  // ---------- Conversation history (signed-in users) ----------

  const resetChat = useCallback(() => {
    setMessages([]);
    setInput("");
    setError(null);
    setChip(null);
    setTruncatedNotes(false);
    setConversationId(null);
    setConfirmDeleteId(null);
  }, []);

  const loadHistory = useCallback(async (cursor?: string) => {
    setHistoryStatus("loading");
    try {
      const data = await listAiConversations(cursor);
      setHistoryItems((prev) =>
        cursor && prev ? [...prev, ...data.conversations] : data.conversations
      );
      setHistoryNextCursor(data.nextCursor);
      setHistoryStatus("idle");
    } catch {
      setHistoryStatus("error");
    }
  }, []);

  const toggleHistory = () => {
    const next = !historyOpen;
    setHistoryOpen(next);
    if (next && historyItems === null) void loadHistory();
  };

  const openConversation = async (id: string) => {
    if (busy) return;
    try {
      const data = await getAiConversation(id);
      setMessages(
        data.messages
          .filter(
            (m) =>
              (m.role === "user" || m.role === "assistant") &&
              m.content.length > 0
          )
          .map((m) => ({
            id: nextIdRef.current++,
            role: m.role as "user" | "assistant",
            content: m.content,
          }))
      );
      setConversationId(id);
      setChip(null);
      setError(null);
      setTruncatedNotes(false);
      setHistoryOpen(false);
    } catch {
      setError({ message: "Could not load that conversation." });
    }
  };

  const removeConversation = async (id: string) => {
    setConfirmDeleteId(null);
    try {
      await deleteAiConversation(id);
      setHistoryItems((prev) => prev?.filter((c) => c.id !== id) ?? prev);
      if (id === conversationId) resetChat();
    } catch {
      setError({ message: "Could not delete that conversation." });
    }
  };

  const statusText =
    status === "sending"
      ? "Sending your question."
      : status === "streaming"
        ? "Receiving the answer."
        : error
          ? `Error: ${error.message}`
          : "";

  return (
    <div className="relative px-4 sm:px-6 lg:px-8 text-ink overflow-x-hidden">
      {/* Background */}
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/parchment-bg.webp')" }}
      ></div>
      <div className="absolute inset-0 -z-10 bg-parchment/90"></div>

      {/* Sacred Glow */}
      <div className="absolute inset-0 -z-0">
        <div className="absolute top-1/4 left-1/4 w-[35vw] h-[35vw] rounded-full bg-gold/25 blur-[150px]" />
        <div className="absolute bottom-1/3 right-1/4 w-[25vw] h-[25vw] rounded-full bg-crimson/25 blur-[120px]" />
      </div>

      {/* Container */}
      <div className="relative z-10 w-full max-w-3xl mx-auto bg-gradient-to-br from-linen to-parchment/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-olive/20 overflow-hidden overflow-x-hidden">
        {/* Header */}
        <h2 id="ai-chat-title" className="sr-only">
          Sacred AI Chat
        </h2>
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-labelledby="ai-chat-title"
          aria-expanded={isOpen}
          className="w-full flex items-center justify-between px-6 py-4 border-b border-olive/20 bg-olive/10 hover:bg-olive/20 transition"
        >
          <span className="text-xl sm:text-2xl font-bold text-olive flex items-center gap-2">
            <Sparkles className="text-gold" size={22} />
            Sacred AI Chat
          </span>

          {/* Animated Caret with Hover, Click, and Pulsing Glow */}
          <motion.div
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="cursor-pointer relative"
            whileHover={{ y: -2, scale: 1.15 }}
            whileTap={{ scale: 0.95 }}
          >
            {/* Pulsing Glow when closed */}
            {!isOpen && (
              <motion.span
                className="absolute inset-0 rounded-full"
                style={{ boxShadow: "0 0 8px rgba(212,175,55,0.6)" }}
                animate={{ scale: [1, 1.3, 1], opacity: [0.7, 0.3, 0.7] }}
                transition={{
                  repeat: Infinity,
                  duration: 1.5,
                  ease: "easeInOut",
                }}
              />
            )}
            <ChevronDown className="text-olive relative z-10" size={20} />
          </motion.div>
        </button>

        {/* Expandable Section */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              {/* Active context chip + truncation notice */}
              {(chip || truncatedNotes) && (
                <div className="flex flex-wrap items-center gap-2 px-6 pt-4">
                  {chip && (
                    <span className="inline-flex items-center rounded-full border border-gold/50 bg-gold/10 px-3 py-1 text-xs font-semibold text-olive">
                      {chip}
                    </span>
                  )}
                  {truncatedNotes && (
                    <span className="text-xs text-taupe">
                      Showing your 30 most recent notes.
                    </span>
                  )}
                </div>
              )}

              {/* History + New chat (signed-in users only) */}
              {sessionStatus === "authenticated" && (
                <div className="px-6 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleHistory}
                      aria-expanded={historyOpen}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-olive/30 bg-white/70 px-4 text-sm font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                    >
                      <History size={16} />
                      History
                    </button>
                    <button
                      type="button"
                      onClick={resetChat}
                      disabled={busy}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-olive/30 bg-white/70 px-4 text-sm font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson disabled:opacity-50"
                    >
                      <Plus size={16} />
                      New chat
                    </button>
                  </div>

                  {historyOpen && (
                    <div
                      role="region"
                      aria-label="Conversation history"
                      className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-olive/20 bg-white/60"
                    >
                      {historyStatus === "loading" && historyItems === null ? (
                        <p className="px-4 py-3 text-sm text-taupe">Loading history…</p>
                      ) : historyStatus === "error" && historyItems === null ? (
                        <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-crimson">
                          <span>Could not load history.</span>
                          <button
                            type="button"
                            onClick={() => void loadHistory()}
                            className="min-h-11 rounded-full px-3 font-semibold hover:bg-crimson/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                          >
                            Retry
                          </button>
                        </div>
                      ) : historyItems && historyItems.length > 0 ? (
                        <ul className="divide-y divide-olive/10">
                          {historyItems.map((c) => (
                            <li key={c.id} className="flex items-center gap-1 px-2 py-1">
                              {confirmDeleteId === c.id ? (
                                <div className="flex w-full flex-wrap items-center gap-2 px-2 py-2 text-sm">
                                  <span className="text-ink">Delete this chat?</span>
                                  <button
                                    type="button"
                                    onClick={() => void removeConversation(c.id)}
                                    className="min-h-11 rounded-full bg-crimson px-3 font-semibold text-white hover:bg-wine focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    autoFocus
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="min-h-11 rounded-full px-3 font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void openConversation(c.id)}
                                    disabled={busy}
                                    className="min-h-11 flex-1 truncate rounded-lg px-2 text-left text-sm text-ink hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson disabled:opacity-50"
                                  >
                                    <span className="block truncate font-semibold">
                                      {c.title ?? "Untitled chat"}
                                    </span>
                                    <span className="block text-xs text-taupe">
                                      {new Date(c.updatedAt).toLocaleDateString(undefined, {
                                        month: "short",
                                        day: "numeric",
                                      })}
                                      {" · "}
                                      {c.messageCount} messages
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(c.id)}
                                    aria-label={`Delete conversation ${c.title ?? "untitled"}`}
                                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-taupe hover:bg-crimson/10 hover:text-crimson focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="px-4 py-3 text-sm text-taupe">
                          No saved conversations yet.
                        </p>
                      )}
                      {historyNextCursor && (
                        <div className="border-t border-olive/10 px-2 py-1">
                          <button
                            type="button"
                            onClick={() => void loadHistory(historyNextCursor)}
                            disabled={historyStatus === "loading"}
                            className="min-h-11 w-full rounded-lg px-3 text-sm font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson disabled:opacity-50"
                          >
                            {historyStatus === "loading" ? "Loading…" : "Load more"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Transcript */}
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="p-6 min-h-[200px] max-h-[400px] overflow-y-auto font-serif text-lg leading-relaxed text-ink break-words"
              >
                {messages.length === 0 ? (
                  <div className="break-words">
                    <p className="text-taupe font-sans">
                      Ask a question about the{" "}
                      <span className="font-semibold text-crimson">Bible</span>…
                    </p>
                    {pageContext && sessionStatus === "unauthenticated" && (
                      <p className="mt-4 text-sm text-taupe font-sans">
                        <Link
                          href="/login"
                          className="font-semibold text-crimson underline underline-offset-2 hover:text-wine"
                        >
                          Sign in
                        </Link>{" "}
                        to use AI study tools on this chapter.
                      </p>
                    )}
                    {pageContext && sessionStatus === "authenticated" && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {pageContext.verse != null && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                requestAction({
                                  action: "explain_verse",
                                  book: pageContext.book,
                                  chapter: pageContext.chapter,
                                  verse: pageContext.verse,
                                })
                              }
                              className="rounded-full border border-olive/30 bg-white/70 px-3 py-1 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                            >
                              Explain {pageContext.book}{" "}
                              {pageContext.chapter}:{pageContext.verse}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestAction({
                                  action: "cross_references",
                                  book: pageContext.book,
                                  chapter: pageContext.chapter,
                                  verse: pageContext.verse,
                                })
                              }
                              className="rounded-full border border-olive/30 bg-white/70 px-3 py-1 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                            >
                              Cross-references
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            requestAction({
                              action: "summarize_notes",
                              book: pageContext.book,
                              chapter: pageContext.chapter,
                            })
                          }
                          className="rounded-full border border-olive/30 bg-white/70 px-3 py-1 text-xs font-semibold text-olive hover:bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                        >
                          Summarize my notes on {pageContext.book}{" "}
                          {pageContext.chapter}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={
                          m.role === "user"
                            ? "self-end max-w-[85%] rounded-2xl bg-olive/10 px-4 py-2 font-sans text-base"
                            : "self-start max-w-full"
                        }
                      >
                        {m.role === "user" ? (
                          <p className="whitespace-pre-wrap">{m.content}</p>
                        ) : m.content ? (
                          <div className="italic">
                            <AiMarkdown text={m.content} />
                          </div>
                        ) : (
                          <p className="text-taupe font-sans animate-pulse">
                            Thinking…
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Polite live region: announces state transitions only, never per-token */}
              <p aria-live="polite" className="sr-only">
                {statusText}
              </p>

              {/* Error banner */}
              {error && (
                <div
                  role="alert"
                  className="mx-6 mb-3 flex items-center justify-between gap-3 rounded-xl border border-crimson/30 bg-crimson/10 px-4 py-3 text-sm text-crimson"
                >
                  <span>
                    {error.message}
                    {error.retryAfterSeconds
                      ? ` Try again in about ${error.retryAfterSeconds}s.`
                      : ""}
                  </span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setError(null)}
                      className="rounded-full px-3 py-1 font-semibold hover:bg-crimson/10"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={retry}
                      className="rounded-full bg-crimson px-3 py-1 font-semibold text-white hover:bg-wine"
                    >
                      Retry
                    </button>
                  </span>
                </div>
              )}

              {/* Question Input */}
              <form
                onSubmit={submit}
                className="flex items-center gap-3 border-t border-olive/20 px-6 py-4 bg-linen/70"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="e.g., What does the book of Romans talk about?"
                  className="flex-grow p-3 rounded-full border border-olive/30 bg-white/70 shadow-inner focus:ring-2 focus:ring-gold text-sm sm:text-base min-w-0 break-words"
                  disabled={busy}
                  aria-label="Ask a question about the Bible"
                />
                {busy ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="flex items-center gap-2 px-6 py-2 rounded-full font-semibold text-white bg-olive hover:bg-wine shadow-lg transition"
                    aria-label="Stop generating"
                  >
                    <Square size={14} />
                    Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="px-6 py-2 rounded-full font-semibold text-white bg-crimson hover:bg-wine shadow-lg transition disabled:bg-crimson/50"
                    disabled={!input.trim()}
                  >
                    Ask
                  </button>
                )}
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// Assistant replies render as markdown; Bible references like "John 3:16"
// become links to the chapter deep-link when they parse cleanly.
function AiMarkdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      components={{
        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
        a: ({ href, children }) =>
          href?.startsWith("/") ? (
            <Link
              href={href}
              className="text-crimson underline underline-offset-2 hover:text-wine"
            >
              {children}
            </Link>
          ) : (
            <a
              href={href}
              className="text-crimson underline underline-offset-2 hover:text-wine"
            >
              {children}
            </a>
          ),
      }}
    >
      {linkifyBibleReferences(text)}
    </ReactMarkdown>
  );
}

export default AiChat;
