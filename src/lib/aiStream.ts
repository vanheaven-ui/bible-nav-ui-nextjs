// Client-side helper for POST /api/ai. The route answers with an SSE stream of
// JSON events: {"type":"token","text":...} deltas, {"type":"meta",...} flags,
// then {"type":"done"} or {"type":"error","message":...}. No SDK code here —
// fetch + stream reading only, so it stays small in the client bundle.

export interface AiChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type AiActionKind =
  | "explain_verse"
  | "cross_references"
  | "summarize_notes";

export interface AiActionRequest {
  action: AiActionKind;
  book: string;
  chapter: number;
  verse?: number;
}

export interface AiStreamMeta {
  truncatedNotes?: boolean;
}

export class AiRequestError extends Error {
  status?: number;
  retryAfterSeconds?: number;

  constructor(message: string, status?: number, retryAfterSeconds?: number) {
    super(message);
    this.name = "AiRequestError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

// Returns the transcript cut off right after its last user message — used to
// drop a truncated/partial assistant reply before retrying so it is neither
// sent back to the server nor left next to the new answer.
export function truncateAfterLastUser<T extends { role: string }>(
  messages: T[]
): T[] {
  const lastUserIndex = messages.map((m) => m.role).lastIndexOf("user");
  return lastUserIndex === -1 ? [] : messages.slice(0, lastUserIndex + 1);
}

interface AiStreamEvent {
  type: "token" | "done" | "error" | "meta";
  text?: string;
  message?: string;
  truncatedNotes?: boolean;
}

export interface StreamOptions {
  signal?: AbortSignal;
  onToken: (text: string) => void;
  onMeta?: (meta: AiStreamMeta) => void;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      body !== null &&
      typeof body === "object" &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "string"
    ) {
      return (body as { error: string }).error;
    }
  } catch {
    // fall through to generic message
  }
  return "The AI request failed. Please try again.";
}

async function streamAiRequest(
  payload: unknown,
  options: StreamOptions
): Promise<void> {
  const response = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: options.signal,
  });

  if (!response.ok || !response.body) {
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new AiRequestError(
      await readErrorMessage(response),
      response.status,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const handleEvent = (raw: string) => {
    const data = raw
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) return;

    let event: AiStreamEvent;
    try {
      event = JSON.parse(data) as AiStreamEvent;
    } catch {
      return; // ignore malformed frames
    }

    if (event.type === "token" && typeof event.text === "string") {
      options.onToken(event.text);
    } else if (event.type === "meta") {
      options.onMeta?.({ truncatedNotes: event.truncatedNotes === true });
    } else if (event.type === "error") {
      throw new AiRequestError(
        event.message ?? "The AI response was interrupted. Please try again."
      );
    }
    // "done" needs no action — the stream closing ends the read loop.
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary: number;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        handleEvent(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleEvent(buffer);
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

// Free-form chat: sends the recent transcript; the server streams the reply.
export function streamAiChat(
  messages: AiChatMessage[],
  options: StreamOptions
): Promise<void> {
  return streamAiRequest({ messages }, options);
}

// Context-aware action: sends only structured context — the server builds
// the prompt and fetches verse/note data itself.
export function streamAiAction(
  request: AiActionRequest,
  options: StreamOptions
): Promise<void> {
  return streamAiRequest(request, options);
}
