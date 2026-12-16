import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcrypt";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import {
  badRequest,
  parseJsonBody,
  signupSchema,
  tooManyRequests,
} from "@/lib/validation";

interface RegisterResponse {
  user: {
    id: string;
    username: string | null;
    email: string | null;
  };
}

export async function POST(req: Request) {
  const limit = rateLimit(`signup:${clientIp(req)}`);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfterSeconds ?? 60);
  }

  try {
    const body = await parseJsonBody(req);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(
        body === null ? "Invalid JSON body" : (parsed.error.issues[0]?.message ?? "Invalid request body")
      );
    }
    const { username, email, password } = parsed.data;

    // Keep the app's existing password policy on top of the schema minimum.
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      return badRequest("Password must contain at least one letter and one number");
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: { username, email, password: hashedPassword },
    });

    const response: RegisterResponse = {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    };

    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
