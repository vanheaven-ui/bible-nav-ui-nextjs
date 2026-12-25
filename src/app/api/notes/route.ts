import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  intParam,
  noteCreateSchema,
  parseJsonBody,
} from "@/lib/validation";

// -------------------------------------------------------------
// GET: Fetch notes with optional filters and pagination
// -------------------------------------------------------------
export async function GET(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userId = session.user.id;
    const { searchParams } = new URL(req.url);

    const book = searchParams.get("book") ?? undefined;
    const chapter = intParam(searchParams.get("chapter"));
    const verse = intParam(searchParams.get("verse"));

    const page = Math.max(1, intParam(searchParams.get("page")) ?? 1);
    const limit = Math.min(
      100,
      Math.max(1, intParam(searchParams.get("limit")) ?? 50)
    );
    const skip = (page - 1) * limit;

    const where = {
      userId,
      ...(book ? { book } : {}),
      ...(chapter ? { chapter } : {}),
      ...(verse ? { verse } : {}),
    };

    const [notes, total] = await prisma.$transaction([
      prisma.note.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.note.count({ where }),
    ]);

    return NextResponse.json(
      { notes, total, page, pages: Math.ceil(total / limit) },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /notes error:", error);
    return NextResponse.json(
      { error: "Failed to fetch notes" },
      { status: 500 }
    );
  }
}

// -------------------------------------------------------------
// POST: Create a new note
// -------------------------------------------------------------
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userId = session.user.id;
    const body = await parseJsonBody(req);
    const parsed = noteCreateSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(
        body === null ? "Invalid JSON body" : (parsed.error.issues[0]?.message ?? "Invalid request body")
      );
    }
    const { book, chapter, verse, content } = parsed.data;

    const note = await prisma.note.create({
      data: {
        userId,
        book,
        chapter,
        verse,
        content: typeof content === "string" ? content : JSON.stringify(content),
      },
    });

    return NextResponse.json(note, { status: 201 });
  } catch (error) {
    console.error("POST /notes error:", error);
    return NextResponse.json(
      { error: "Failed to create note" },
      { status: 500 }
    );
  }
}
