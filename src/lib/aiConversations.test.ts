import { describe, expect, it, vi, beforeEach } from "vitest";

const conversationFindFirst = vi.hoisted(() => vi.fn());
const conversationCreate = vi.hoisted(() => vi.fn());
const conversationUpdate = vi.hoisted(() => vi.fn());
const messageCount = vi.hoisted(() => vi.fn());
const messageCreate = vi.hoisted(() => vi.fn());
const transaction = vi.hoisted(() => vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)));

vi.mock("./prisma", () => ({
  prisma: {
    conversation: {
      findFirst: conversationFindFirst,
      create: conversationCreate,
      update: conversationUpdate,
    },
    message: { count: messageCount, create: messageCreate },
    $transaction: transaction,
  },
}));

import {
  aiActionHistoryLabel,
  conversationTitle,
  findOwnedConversation,
  saveExchange,
} from "./aiConversations";

const CUID = `c${"a".repeat(24)}`;

describe("conversationTitle", () => {
  it("collapses whitespace and keeps short seeds", () => {
    expect(conversationTitle("  What   is\n love? ")).toBe("What is love?");
  });

  it("truncates long seeds with an ellipsis", () => {
    const title = conversationTitle("x".repeat(200));
    expect(title.length).toBe(80);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("aiActionHistoryLabel", () => {
  it("labels verse actions with the reference", () => {
    expect(
      aiActionHistoryLabel({
        action: "explain_verse",
        book: "John",
        chapter: 3,
        verse: 16,
      })
    ).toBe("Explain John 3:16");
    expect(
      aiActionHistoryLabel({
        action: "cross_references",
        book: "John",
        chapter: 3,
        verse: 16,
      })
    ).toBe("Cross-references for John 3:16");
  });

  it("labels chapter-level actions without a verse", () => {
    expect(
      aiActionHistoryLabel({
        action: "summarize_notes",
        book: "Romans",
        chapter: 8,
      })
    ).toBe("Summarize my notes on Romans 8");
  });
});

describe("findOwnedConversation", () => {
  beforeEach(() => conversationFindFirst.mockReset());

  it("scopes the lookup by userId and id", async () => {
    conversationFindFirst.mockResolvedValue({ id: CUID });
    await expect(findOwnedConversation("user-1", CUID)).resolves.toEqual({
      id: CUID,
    });
    expect(conversationFindFirst).toHaveBeenCalledWith({
      where: { id: CUID, userId: "user-1" },
      select: { id: true },
    });
  });
});

describe("saveExchange", () => {
  beforeEach(() => {
    conversationFindFirst.mockReset();
    conversationCreate.mockReset();
    conversationUpdate.mockReset();
    messageCount.mockReset();
    messageCreate.mockReset();
    transaction.mockClear();
    conversationCreate.mockResolvedValue({ id: CUID });
    messageCreate.mockResolvedValue({});
    conversationUpdate.mockResolvedValue({});
    messageCount.mockResolvedValue(0);
  });

  it("creates a titled conversation and stores both messages", async () => {
    const id = await saveExchange({
      userId: "user-1",
      userMessage: "What is love?",
      assistantMessage: "Love is…",
      titleSeed: "What is love?",
      context: { book: "John", chapter: 3, verse: 16, action: "explain_verse" },
    });

    expect(id).toBe(CUID);
    expect(conversationCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-1",
          title: "What is love?",
          book: "John",
          chapter: 3,
          verse: 16,
          action: "explain_verse",
        }),
      })
    );
    expect(messageCreate).toHaveBeenCalledTimes(2);
    expect(messageCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({ role: "user", content: "What is love?" }),
      })
    );
    expect(messageCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          role: "assistant",
          content: "Love is…",
        }),
      })
    );
  });

  it("appends to an owned conversation without creating a new one", async () => {
    conversationFindFirst.mockResolvedValue({ id: CUID });

    const id = await saveExchange({
      userId: "user-1",
      conversationId: CUID,
      userMessage: "follow up",
      assistantMessage: "answer",
    });

    expect(id).toBe(CUID);
    expect(conversationCreate).not.toHaveBeenCalled();
    expect(messageCreate).toHaveBeenCalledTimes(2);
  });

  it("returns null for a conversation the user does not own", async () => {
    conversationFindFirst.mockResolvedValue(null);

    const id = await saveExchange({
      userId: "user-1",
      conversationId: CUID,
      userMessage: "hi",
      assistantMessage: "hello",
    });

    expect(id).toBeNull();
    expect(messageCreate).not.toHaveBeenCalled();
  });

  it("stops appending once the conversation hits the message cap", async () => {
    conversationFindFirst.mockResolvedValue({ id: CUID });
    messageCount.mockResolvedValue(100);

    const id = await saveExchange({
      userId: "user-1",
      conversationId: CUID,
      userMessage: "hi",
      assistantMessage: "hello",
    });

    expect(id).toBe(CUID);
    expect(messageCreate).not.toHaveBeenCalled();
  });
});
