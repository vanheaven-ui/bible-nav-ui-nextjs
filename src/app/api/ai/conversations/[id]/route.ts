import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { prisma } from "@/lib/prisma";
import { conversationIdSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

const MAX_MESSAGES = 100;

// Stored message content is history data only — it is rendered back to the
// user and may be sent to the model as plain transcript turns, never as
// instructions.
export async function GET(req: NextRequest, context: Context) {
  const { id } = await context.params;
  if (!conversationIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid conversation id" }, { status: 400 });
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const conversation = await prisma.conversation.findFirst({
      where: { id, userId: session.user.id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          take: MAX_MESSAGES,
          select: { id: true, role: true, content: true, createdAt: true },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    const { messages, ...rest } = conversation;
    return NextResponse.json({ conversation: rest, messages });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: Context) {
  const { id } = await context.params;
  if (!conversationIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid conversation id" }, { status: 400 });
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = rateLimit(`ai-del:${clientIp(req)}`, 30);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds ?? 60) } }
    );
  }

  try {
    const deleted = await prisma.conversation.deleteMany({
      where: { id, userId: session.user.id },
    });
    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ message: "Deleted successfully" });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
