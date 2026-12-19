import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ generateContentStream: vi.fn() }));
const generateContentStream = mocks.generateContentStream;

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContentStream };
  },
}));

import { toGeminiContents, streamGeminiText, GEMINI_MODEL } from "./gemini";
import type { AiChatMessage } from "./gemini";

const msg = (role: "user" | "assistant", content: string): AiChatMessage => ({
  role,
  content,
});

describe("toGeminiContents", () => {
  it("maps assistant to model and user to user", () => {
    const contents = toGeminiContents([msg("user", "q"), msg("assistant", "a")]);
    expect(contents).toEqual([
      { role: "user", parts: [{ text: "q" }] },
      { role: "model", parts: [{ text: "a" }] },
    ]);
  });

  it("drops leading assistant messages so the first turn is a user turn", () => {
    const contents = toGeminiContents([
      msg("assistant", "orphan"),
      msg("user", "q"),
    ]);
    expect(contents).toEqual([{ role: "user", parts: [{ text: "q" }] }]);
  });

  it("merges consecutive same-role turns into multiple parts", () => {
    const contents = toGeminiContents([
      msg("user", "q1"),
      msg("user", "q2"),
      msg("assistant", "a1"),
      msg("assistant", "a2"),
    ]);
    expect(contents).toHaveLength(2);
    expect(contents[0].parts).toEqual([{ text: "q1" }, { text: "q2" }]);
    expect(contents[1].parts).toEqual([{ text: "a1" }, { text: "a2" }]);
  });

  it("trims history to the last 12 messages", () => {
    const messages = Array.from({ length: 20 }, (_, i) =>
      msg(i % 2 === 0 ? "user" : "assistant", `m${i}`)
    );
    messages[messages.length - 1] = msg("user", "last");
    const contents = toGeminiContents(messages);
    const totalParts = contents.reduce((n, c) => n + (c.parts?.length ?? 0), 0);
    expect(totalParts).toBe(12);
    const json = JSON.stringify(contents);
    expect(json).toContain("m18");
    expect(json).toContain("last");
    expect(json).not.toContain("m7");
  });
});

describe("streamGeminiText", () => {
  it("yields text deltas from generateContentStream", async () => {
    generateContentStream.mockResolvedValue(
      (async function* () {
        yield { text: "Hello" };
        yield { text: " world" };
        yield { text: undefined };
        yield { text: "!" };
      })()
    );

    const chunks: string[] = [];
    for await (const text of streamGeminiText(
      [msg("user", "hi")],
      "test-key"
    )) {
      chunks.push(text);
    }
    expect(chunks).toEqual(["Hello", " world", "!"]);

    expect(generateContentStream).toHaveBeenCalledWith(
      expect.objectContaining({
        model: GEMINI_MODEL,
        contents: [{ role: "user", parts: [{ text: "hi" }] }],
        config: expect.objectContaining({ systemInstruction: expect.any(String) }),
      })
    );
  });

  it("propagates mid-stream errors to the caller", async () => {
    generateContentStream.mockResolvedValue(
      (async function* () {
        yield { text: "partial" };
        throw new Error("gemini exploded");
      })()
    );

    const chunks: string[] = [];
    await expect(
      (async () => {
        for await (const text of streamGeminiText([msg("user", "hi")], "k")) {
          chunks.push(text);
        }
      })()
    ).rejects.toThrow("gemini exploded");
    expect(chunks).toEqual(["partial"]);
  });
});
