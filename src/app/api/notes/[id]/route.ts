import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Updated Context type for Next.js 15 async dynamic params
type Context = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, context: Context) {
  const params = await context.params; // Await to resolve the Promise
  const id = params.id;

  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    const note = await prisma.note.findFirst({
      where: { id, userId },
    });

    if (!note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    return NextResponse.json(note);
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";
    return NextResponse.json(
      { error: `Failed to fetch note: ${errorMessage}` },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: Context) {
  const params = await context.params; // Await to resolve the Promise
  const id = params.id;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    const deleted = await prisma.note.deleteMany({
      where: { id, userId },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Deleted successfully" });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";
    return NextResponse.json(
      { error: `Failed to delete note: ${errorMessage}` },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, context: Context) {
  const params = await context.params; // Await to resolve the Promise
  const id = params.id;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    const body = await req.json();
    const { content } = body;

    if (!content) {
      return NextResponse.json({ error: "content is required" }, { status: 400 });
    }

    const contentStr = JSON.stringify(content);
    if (contentStr.length > 50000) {
      return NextResponse.json({ error: "Note content too large" }, { status: 400 });
    }

    const updated = await prisma.note.updateMany({
      where: { id, userId },
      data: { content },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Note not found or nothing updated" },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Updated successfully" });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";
    return NextResponse.json(
      { error: `Failed to update note: ${errorMessage}` },
      { status: 500 }
    );
  }
}
