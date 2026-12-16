import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  badRequest,
  favoritePatchSchema,
  parseJsonBody,
} from "@/lib/validation";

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
    const favorite = await prisma.favorite.findFirst({
      where: { id, userId },
    });

    if (!favorite) {
      return NextResponse.json(
        { error: "Favorite not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(favorite);
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";
    return NextResponse.json(
      { error: `Failed to fetch favorite: ${errorMessage}` },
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
    const deleted = await prisma.favorite.deleteMany({
      where: { id, userId },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Favorite not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Deleted successfully" });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";
    return NextResponse.json(
      { error: `Failed to delete favorite: ${errorMessage}` },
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
    const body = await parseJsonBody(req);
    const parsed = favoritePatchSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(
        body === null ? "Invalid JSON body" : (parsed.error.issues[0]?.message ?? "Invalid verseText")
      );
    }
    const { verseText } = parsed.data;

    const updated = await prisma.favorite.updateMany({
      where: { id, userId },
      data: { verseText },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Favorite not found or nothing updated" },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Updated successfully" });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";
    return NextResponse.json(
      { error: `Failed to update favorite: ${errorMessage}` },
      { status: 500 }
    );
  }
}
