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

// Streams SSE events to the client. `body` emits token/meta events; a "done"
// event is appended automatically. Mid-stream failures become an error event
// (headers are already sent, so JSON is impossible); onCancel lets callers
// stop upstream work when the client disconnects.
function sseResponse(
  body: (send: (event: Record<string, unknown>) => void) => Promise<void>,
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
        await body(send);
        send({ type: "done" });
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

// Primes the Gemini generator so pre-stream failures still return JSON, then
// streams the first token plus the rest as SSE events.
async function geminiSseResponse(
  messages: AiChatMessage[],
  apiKey: string,
  meta?: Record<string, unknown>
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
    if (meta) send({ type: "meta", ...meta });
    send({ type: "token", text: first.value });
    for await (const text of generator) {
      send({ type: "token", text });
    }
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

  const context = await buildAiActionContext(parsed.data, userId);
  if (context.type === "error") {
    return NextResponse.json(
      { error: context.message },
      { status: context.status }
    );
  }
  if (context.type === "canned") {
    // No model call needed (e.g. user has no notes on this chapter).
    return sseResponse(async (send) => {
      send({ type: "token", text: context.text });
    });
  }
  return geminiSseResponse(
    [{ role: "user", content: context.userMessage }],
    apiKey,
    context.truncatedNotes ? { truncatedNotes: true } : undefined
  );
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
    return handleActionRequest(body, session.user.id, geminiAPIKey);
  }

  const parsed = aiChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(
      body === null
        ? "Invalid JSON body"
        : (parsed.error.issues[0]?.message ?? "Invalid chat messages.")
    );
  }
  return geminiSseResponse(parsed.data.messages, geminiAPIKey);
}
