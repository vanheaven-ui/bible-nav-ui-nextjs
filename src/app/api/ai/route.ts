import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import {
  aiActionRequestSchema,
  aiChatRequestSchema,
  badRequest,
  parseJsonBody,
  tooManyRequests,
} from "@/lib/validation";
import { buildAiActionContext } from "@/lib/aiContext";
import {
  aiActionHistoryLabel,
  findOwnedConversation,
  saveExchange,
} from "@/lib/aiConversations";
import { streamGeminiText, type AiChatMessage } from "@/lib/gemini";

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
  Connection: "keep-alive",
};

function sseEncode(event: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

// Streams SSE events to the client. `body` emits token/meta events and may
// return a payload merged into the final "done" event; a "done" event is
// appended automatically. Mid-stream failures become an error event
// (headers are already sent, so JSON is impossible); onCancel lets callers
// stop upstream work when the client disconnects.
function sseResponse(
  body: (
    send: (event: Record<string, unknown>) => void
  ) => Promise<Record<string, unknown> | void>,
  onCancel?: () => void
): Response {
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        try {
          controller.enqueue(sseEncode(event));
        } catch {
          // Controller already closed/cancelled.
        }
      };
      try {
        const donePayload = await body(send);
        send({ type: "done", ...(donePayload ?? {}) });
      } catch {
        send({
          type: "error",
          message: "The AI response was interrupted. Please try again.",
        });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      }
    },
    cancel() {
      onCancel?.();
    },
  });
  return new Response(stream, { headers: SSE_HEADERS });
}

interface PersistContext {
  userId: string;
  conversationId?: string;
  userMessage: string;
  titleSeed?: string;
  context?: {
    book?: string;
    chapter?: number;
    verse?: number;
    action?: string;
  };
}

// Saves the completed exchange after the stream finishes. A persistence
// failure is logged server-side but never surfaced — the user already has
// their answer, and a missing history entry is harmless.
async function persistExchange(
  persist: PersistContext,
  assistantMessage: string
): Promise<string | undefined> {
  try {
    return (
      (await saveExchange({ ...persist, assistantMessage })) ?? undefined
    );
  } catch (err) {
    console.error("Failed to persist AI conversation:", err);
    return undefined;
  }
}

// Primes the Gemini generator so pre-stream failures still return JSON, then
// streams the first token plus the rest as SSE events. When `persist` is
// given, the exchange is saved only after the stream completes successfully —
// partial or aborted answers are never stored.
async function geminiSseResponse(
  messages: AiChatMessage[],
  apiKey: string,
  options?: {
    meta?: Record<string, unknown>;
    persist?: PersistContext;
  }
): Promise<Response> {
  const generator = streamGeminiText(messages, apiKey);
  let first: IteratorResult<string>;
  try {
    first = await generator.next();
  } catch {
    return NextResponse.json(
      { error: "Failed to generate a response." },
      { status: 500 }
    );
  }
  if (first.done) {
    return NextResponse.json(
      { error: "The AI returned an empty response. Please try again." },
      { status: 500 }
    );
  }

  return sseResponse(async (send) => {
    if (options?.meta) send({ type: "meta", ...options.meta });
    let fullText = "";
    const emit = (text: string) => {
      fullText += text;
      send({ type: "token", text });
    };
    emit(first.value);
    for await (const text of generator) {
      emit(text);
    }
    if (!options?.persist) return;
    const conversationId = await persistExchange(
      options.persist,
      fullText
    );
    return conversationId ? { conversationId } : {};
  }, () => void generator.return(undefined));
}

async function handleActionRequest(
  body: unknown,
  userId: string,
  apiKey: string
): Promise<Response> {
  const parsed = aiActionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(
      parsed.error.issues[0]?.message ?? "Invalid AI action request."
    );
  }
  const { action, book, chapter, conversationId } = parsed.data;
  const verse = "verse" in parsed.data ? parsed.data.verse : undefined;

  if (
    conversationId &&
    !(await findOwnedConversation(userId, conversationId))
  ) {
    return NextResponse.json(
      { error: "Conversation not found." },
      { status: 404 }
    );
  }

  const context = await buildAiActionContext(parsed.data, userId);
  if (context.type === "error") {
    return NextResponse.json(
      { error: context.message },
      { status: context.status }
    );
  }

  const historyLabel = aiActionHistoryLabel(parsed.data);
  const persist: PersistContext = {
    userId,
    conversationId,
    userMessage: historyLabel,
    titleSeed: historyLabel,
    context: { book, chapter, verse, action },
  };

  if (context.type === "canned") {
    // No model call needed (e.g. user has no notes on this chapter).
    return sseResponse(async (send) => {
      send({ type: "token", text: context.text });
      const id = await persistExchange(persist, context.text);
      return id ? { conversationId: id } : {};
    });
  }
  return geminiSseResponse(
    [{ role: "user", content: context.userMessage }],
    apiKey,
    {
      meta: context.truncatedNotes ? { truncatedNotes: true } : undefined,
      persist,
    }
  );
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const geminiAPIKey = process.env.GEMINI_API_KEY;
  if (!geminiAPIKey) {
    return NextResponse.json(
      { error: "AI service not configured." },
      { status: 503 }
    );
  }

  const limit = rateLimit(`ai:${clientIp(req)}`);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfterSeconds ?? 60);
  }

  const body = await parseJsonBody(req);

  if (body !== null && typeof body === "object" && "action" in body) {
    return handleActionRequest(body, userId, geminiAPIKey);
  }

  const parsed = aiChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(
      body === null
        ? "Invalid JSON body"
        : (parsed.error.issues[0]?.message ?? "Invalid chat messages.")
    );
  }

  const { messages, conversationId } = parsed.data;
  if (conversationId && !(await findOwnedConversation(userId, conversationId))) {
    return NextResponse.json(
      { error: "Conversation not found." },
      { status: 404 }
    );
  }

  const lastUserMessage = messages[messages.length - 1];
  return geminiSseResponse(messages, geminiAPIKey, {
    persist: {
      userId,
      conversationId,
      userMessage: lastUserMessage.content,
      titleSeed: lastUserMessage.content,
    },
  });
}
