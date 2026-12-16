import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { auth } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import {
  aiPromptSchema,
  badRequest,
  parseJsonBody,
  tooManyRequests,
} from "@/lib/validation";

const SYSTEM_INSTRUCTION =
  "You are a helpful and knowledgeable Bible expert. Your purpose is to answer user questions about the Bible concisely and accurately. Use your deep understanding of biblical texts, characters, and theological concepts to provide helpful and insightful responses. Please format your responses clearly using markdown.";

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

  try {
    const body = await parseJsonBody(req);
    const parsed = aiPromptSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(
        body === null ? "Invalid JSON body" : (parsed.error.issues[0]?.message ?? "Invalid or missing prompt.")
      );
    }
    const { prompt } = parsed.data;

    const genAI = new GoogleGenerativeAI(geminiAPIKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      systemInstruction: {
        role: "system",
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
    });

    const response = result.response;
    const text = response.text();

    return NextResponse.json({ answer: text });
  } catch (error) {
    console.error("AI API Error:", error);
    return NextResponse.json(
      { error: "Failed to generate a response." },
      { status: 500 }
    );
  }
}
