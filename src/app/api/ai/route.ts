import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import {
  aiChatRequestSchema,
  badRequest,
  parseJsonBody,
  tooManyRequests,
} from "@/lib/validation";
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
  const parsed = aiChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest(
      body === null
        ? "Invalid JSON body"
        : (parsed.error.issues[0]?.message ?? "Invalid chat messages.")
    );
  }
  const messages: AiChatMessage[] = parsed.data.messages;

  // Prime the generator before committing to a streamed response so failures
  // that happen before the first token still return a JSON error.
  const generator = streamGeminiText(messages, geminiAPIKey);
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

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(sseEncode({ type: "token", text: first.value }));
        for await (const text of generator) {
          controller.enqueue(sseEncode({ type: "token", text }));
        }
        controller.enqueue(sseEncode({ type: "done" }));
      } catch {
        // Mid-stream failure: end cleanly with an error event the client
        // renders inline (headers are already sent, so JSON is impossible).
        try {
          controller.enqueue(
            sseEncode({
              type: "error",
              message: "The AI response was interrupted. Please try again.",
            })
          );
        } catch {
          // Controller already closed/cancelled.
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      }
    },
    cancel() {
      // Client disconnected or aborted — stop pulling from Gemini.
      void generator.return(undefined);
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
