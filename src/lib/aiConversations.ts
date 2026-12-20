import { prisma } from "./prisma";
import type { AiActionRequest } from "./aiContext";

// Server-only helpers for persisting AI conversations. Everything here is
// scoped by userId — callers must already hold a verified session user id.

export const MAX_CONVERSATION_MESSAGES = 100;
const MAX_STORED_MESSAGE_CHARS = 20_000;
const MAX_TITLE_CHARS = 80;

// Human-readable label stored as the "user" turn for context-aware actions,
// so a reopened conversation reads naturally instead of showing the raw
// server-built prompt.
export function aiActionHistoryLabel(req: AiActionRequest): string {
  const verse = "verse" in req ? req.verse : undefined;
  const ref = verse
    ? `${req.book} ${req.chapter}:${verse}`
    : `${req.book} ${req.chapter}`;
  switch (req.action) {
    case "explain_verse":
      return `Explain ${ref}`;
    case "cross_references":
      return `Cross-references for ${ref}`;
    case "summarize_notes":
      return `Summarize my notes on ${ref}`;
  }
}

export function conversationTitle(seed: string): string {
  const clean = seed.replace(/\s+/g, " ").trim();
  if (clean.length <= MAX_TITLE_CHARS) return clean;
  return `${clean.slice(0, MAX_TITLE_CHARS - 1).trimEnd()}…`;
}

// Returns the conversation only when it belongs to the user — anything else
// (missing or another user's id) is indistinguishable and returns null.
export async function findOwnedConversation(userId: string, id: string) {
  return prisma.conversation.findFirst({
    where: { id, userId },
    select: { id: true },
  });
}

export interface SaveExchangeInput {
  userId: string;
  // Undefined → start a new conversation (titled from titleSeed).
  conversationId?: string;
  userMessage: string;
  assistantMessage: string;
  titleSeed?: string;
  context?: {
    book?: string;
    chapter?: number;
    verse?: number;
    action?: string;
  };
}

// Persists one completed exchange. Returns the conversation id, or null when
// there is nothing to attach to (unknown/foreign conversation id, or the
// conversation already hit the message cap). Throws on database failure —
// callers must catch so a save failure never breaks the streamed answer.
export async function saveExchange(
  input: SaveExchangeInput
): Promise<string | null> {
  const { userId, conversationId, userMessage, assistantMessage } = input;

  let convoId = conversationId;
  if (convoId) {
    const owned = await findOwnedConversation(userId, convoId);
    if (!owned) return null;
    const count = await prisma.message.count({ where: { conversationId: convoId } });
    if (count >= MAX_CONVERSATION_MESSAGES) return convoId;
  } else {
    const created = await prisma.conversation.create({
      data: {
        userId,
        title: input.titleSeed ? conversationTitle(input.titleSeed) : null,
        book: input.context?.book,
        chapter: input.context?.chapter,
        verse: input.context?.verse,
        action: input.context?.action,
      },
      select: { id: true },
    });
    convoId = created.id;
  }

  const clamp = (s: string) => s.slice(0, MAX_STORED_MESSAGE_CHARS);
  await prisma.$transaction([
    prisma.message.create({
      data: { conversationId: convoId, role: "user", content: clamp(userMessage) },
    }),
    prisma.message.create({
      data: {
        conversationId: convoId,
        role: "assistant",
        content: clamp(assistantMessage),
      },
    }),
    // Bump updatedAt so the conversation resurfaces at the top of History.
    prisma.conversation.update({
      where: { id: convoId },
      data: { updatedAt: new Date() },
    }),
  ]);

  return convoId;
}
