import { z } from "zod";
import { BOOK_CHAPTERS } from "./bibleApi";

// ---------- Shared primitives ----------

const bookName = z.string().min(1).max(50);
const chapterNumber = z.number().int().positive().max(200);
const verseNumber = z.number().int().positive().max(200);

// ---------- Slate note content ----------
// Clients send `content` as a JSON *string* containing an array of Slate nodes
// (see NoteCard/NotePreview: JSON.parse(note.content)). Accept that string form
// and validate that it parses to a bounded node array. Raw arrays are also
// accepted so the API isn't coupled to the client's serialization choice.

const MAX_SLATE_NODES = 500;
const MAX_SLATE_DEPTH = 10;
const MAX_CONTENT_CHARS = 50_000;

function maxDepth(value: unknown, depth = 0): number {
  if (depth > MAX_SLATE_DEPTH) return depth;
  if (Array.isArray(value)) {
    return value.reduce((max, item) => Math.max(max, maxDepth(item, depth + 1)), depth);
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).reduce(
      (max, item) => Math.max(max, maxDepth(item, depth + 1)),
      depth
    );
  }
  return depth;
}

function isSlateNodeArray(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= MAX_SLATE_NODES &&
    value.every((node) => node !== null && typeof node === "object" && !Array.isArray(node))
  );
}

const slateContentString = z
  .string()
  .max(MAX_CONTENT_CHARS)
  .refine((raw) => {
    try {
      const parsed: unknown = JSON.parse(raw);
      return isSlateNodeArray(parsed) && maxDepth(parsed) <= MAX_SLATE_DEPTH;
    } catch {
      return false;
    }
  }, "content must be a JSON string of a bounded Slate node array");

const slateContentArray = z
  .array(z.record(z.string(), z.unknown()))
  .min(1)
  .max(MAX_SLATE_NODES)
  .refine((nodes) => maxDepth(nodes) <= MAX_SLATE_DEPTH, {
    message: "Note content is too deeply nested",
  })
  .refine((nodes) => JSON.stringify(nodes).length <= MAX_CONTENT_CHARS, {
    message: "Note content too large",
  });

export const noteContentSchema = z.union([slateContentString, slateContentArray]);

// ---------- Route schemas ----------

export const favoriteCreateSchema = z.object({
  book: bookName,
  chapter: chapterNumber,
  verseNumber,
  verseText: z.string().min(1).max(2000),
});

export const favoritePatchSchema = z.object({
  verseText: z.string().min(1).max(2000),
});

export const noteCreateSchema = z.object({
  book: bookName,
  chapter: chapterNumber,
  verse: verseNumber,
  content: noteContentSchema,
});

export const notePatchSchema = z.object({
  content: noteContentSchema,
});

export const signupSchema = z.object({
  username: z.string().min(1).max(50).optional(),
  email: z.email().max(320),
  password: z.string().min(8).max(200),
});

const aiChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(4000),
});

// Prisma cuid() ids are 25 chars: 'c' + 24 base36 chars.
const conversationId = z
  .string()
  .regex(/^c[a-z0-9]{24}$/, "Invalid conversation id")
  .optional();

// Client sends its recent transcript; the last message must be the user's
// question so the model always has a fresh prompt to answer.
export const aiChatRequestSchema = z
  .object({
    messages: z.array(aiChatMessageSchema).min(1).max(24),
    conversationId,
  })
  .refine((body) => body.messages[body.messages.length - 1]?.role === "user", {
    message: "The last message must be from the user",
  });

// ---------- Context-aware AI actions ----------
// The client sends only structured context; the server builds the actual
// prompt (and fetches verse/note data itself — client text is never trusted).

const aiBookName = z.string().min(1).max(50);
const aiChapterNumber = z.number().int().positive().max(200);
const aiVerseNumber = z.number().int().positive().max(200);

const isKnownChapter = (v: { book: string; chapter: number }) => {
  const max = BOOK_CHAPTERS[v.book];
  return max !== undefined && v.chapter >= 1 && v.chapter <= max;
};

export const aiActionRequestSchema = z
  .discriminatedUnion("action", [
    z.object({
      action: z.literal("explain_verse"),
      book: aiBookName,
      chapter: aiChapterNumber,
      verse: aiVerseNumber,
      conversationId,
    }),
    z.object({
      action: z.literal("cross_references"),
      book: aiBookName,
      chapter: aiChapterNumber,
      verse: aiVerseNumber,
      conversationId,
    }),
    z.object({
      action: z.literal("summarize_notes"),
      book: aiBookName,
      chapter: aiChapterNumber,
      conversationId,
    }),
  ])
  .refine(isKnownChapter, {
    message: "Unknown book or chapter out of range",
  });

// ---------- AI conversation history ----------

export const conversationIdSchema = z
  .string()
  .regex(/^c[a-z0-9]{24}$/, "Invalid conversation id");

export const conversationListQuerySchema = z.object({
  cursor: conversationIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

// ---------- Helpers ----------

export function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

// Returns the parsed body, or null when the body is missing/not valid JSON.
export async function parseJsonBody(req: Request): Promise<unknown | null> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

// Parses a positive-integer query param; returns undefined for missing/invalid
// values so callers can ignore them instead of passing NaN to Prisma.
export function intParam(value: string | null): number | undefined {
  if (value === null) return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function tooManyRequests(retryAfterSeconds: number) {
  return Response.json(
    { error: "Too many requests. Please try again later." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );
}
