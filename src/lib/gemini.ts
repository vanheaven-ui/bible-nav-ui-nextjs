import { GoogleGenAI, type Content } from "@google/genai";
import type { z } from "zod";
import type { aiChatRequestSchema } from "./validation";

// Server-only module: never import from client components — it pulls in the
// Gemini SDK and the API key stays on the server.

export const GEMINI_MODEL = "gemini-3.8-flash";

export const AI_SYSTEM_INSTRUCTION = [
  "You are a helpful Bible study assistant.",
  "Answer questions about the Bible concisely and accurately, using markdown formatting.",
  "When referencing scripture, cite the book, chapter, and verse in the exact form 'Book Chapter:Verse' (e.g. John 3:16) so references can be linked.",
  "If you are unsure or do not know something, say so plainly.",
  "Never invent verses, quotations, or citations; if you cannot verify a reference, do not present it as scripture.",
].join(" ");

export type AiChatMessage = z.infer<typeof aiChatRequestSchema>["messages"][number];

// Only the most recent turns are sent to Gemini; older context is dropped.
const MAX_HISTORY_MESSAGES = 12;

let client: GoogleGenAI | null = null;

function getClient(apiKey: string): GoogleGenAI {
  if (!client) {
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

// Maps the client transcript (user/assistant) to Gemini contents (user/model),
// trimmed to the last MAX_HISTORY_MESSAGES turns. Gemini expects the first
// turn to be a user turn, so leading assistant messages are dropped, and
// consecutive same-role turns are merged into one content with multiple parts.
export function toGeminiContents(messages: AiChatMessage[]): Content[] {
  const trimmed = messages.slice(-MAX_HISTORY_MESSAGES);
  while (trimmed.length > 0 && trimmed[0].role === "assistant") {
    trimmed.shift();
  }

  const contents: Content[] = [];
  for (const message of trimmed) {
    const role = message.role === "assistant" ? "model" : "user";
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts = [...(last.parts ?? []), { text: message.content }];
    } else {
      contents.push({ role, parts: [{ text: message.content }] });
    }
  }
  return contents;
}

// Yields text deltas from Gemini. Errors surface during iteration, so callers
// must handle rejections from both this call and the returned generator.
export async function* streamGeminiText(
  messages: AiChatMessage[],
  apiKey: string
): AsyncGenerator<string> {
  const ai = getClient(apiKey);
  const stream = await ai.models.generateContentStream({
    model: GEMINI_MODEL,
    contents: toGeminiContents(messages),
    config: { systemInstruction: AI_SYSTEM_INSTRUCTION },
  });

  for await (const chunk of stream) {
    const text = chunk.text;
    if (text) yield text;
  }
}
