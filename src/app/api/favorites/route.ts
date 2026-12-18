import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  badRequest,
  favoriteCreateSchema,
  intParam,
  parseJsonBody,
} from "@/lib/validation";

export async function GET(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const { searchParams } = new URL(req.url);

  const book = searchParams.get("book") ?? undefined;
  const chapter = intParam(searchParams.get("chapter"));

  const page = Math.max(1, intParam(searchParams.get("page")) ?? 1);
  const limit = Math.min(
    100,
    Math.max(1, intParam(searchParams.get("limit")) ?? 50)
  );
  const skip = (page - 1) * limit;

  const where = {
    userId,
    ...(book ? { book } : {}),
    ...(chapter !== undefined ? { chapter } : {}),
  };

  try {
    const [favorites, total] = await prisma.$transaction([
      prisma.favorite.findMany({
        where,
        select: {
          id: true,
          book: true,
          chapter: true,
          verseNumber: true,
          verseText: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.favorite.count({ where }),
    ]);

    return NextResponse.json({
      verses: favorites,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /favorites error:", error);
    return NextResponse.json(
      { error: "Failed to fetch favorites" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    const body = await parseJsonBody(req);
    const parsed = favoriteCreateSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(
        body === null ? "Invalid JSON body" : (parsed.error.issues[0]?.message ?? "Invalid request body")
      );
    }
    const { book, chapter, verseNumber, verseText } = parsed.data;

    const favorite = await prisma.favorite.create({
      data: { userId, book, chapter, verseNumber, verseText },
    });

    return NextResponse.json(favorite, { status: 201 });
  } catch (error) {
    console.error("POST /favorites error:", error);
    return NextResponse.json(
      { error: "Failed to add favorite" },
      { status: 500 }
    );
  }
}
