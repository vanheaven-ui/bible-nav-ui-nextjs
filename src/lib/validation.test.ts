import { describe, expect, it } from "vitest";
import {
  conversationIdSchema,
  conversationListQuerySchema,
  favoriteCreateSchema,
  favoritePatchSchema,
  intParam,
  noteContentSchema,
  noteCreateSchema,
  notePatchSchema,
  signupSchema,
} from "./validation";

const CUID = `c${"a".repeat(24)}`;
const slateString = JSON.stringify([
  { type: "paragraph", children: [{ text: "note" }] },
]);

describe("favoriteCreateSchema", () => {
  const valid = {
    book: "John",
    chapter: 3,
    verseNumber: 16,
    verseText: "For God so loved",
  };

  it("accepts a valid favorite", () => {
    expect(favoriteCreateSchema.safeParse(valid).success).toBe(true);
  });

  it.each([0, -1, 1.5, "3", null, NaN])(
    "rejects invalid chapter: %s",
    (chapter) => {
      expect(
        favoriteCreateSchema.safeParse({ ...valid, chapter }).success
      ).toBe(false);
    }
  );

  it("rejects invalid verseNumber and verseText", () => {
    expect(
      favoriteCreateSchema.safeParse({ ...valid, verseNumber: 0 }).success
    ).toBe(false);
    expect(
      favoriteCreateSchema.safeParse({ ...valid, verseNumber: 2.5 }).success
    ).toBe(false);
    expect(
      favoriteCreateSchema.safeParse({ ...valid, verseText: "" }).success
    ).toBe(false);
    expect(
      favoriteCreateSchema.safeParse({ ...valid, verseText: "x".repeat(2001) })
        .success
    ).toBe(false);
    expect(
      favoriteCreateSchema.safeParse({ ...valid, book: "" }).success
    ).toBe(false);
    expect(
      favoriteCreateSchema.safeParse({ ...valid, book: "b".repeat(51) }).success
    ).toBe(false);
  });
});

describe("favoritePatchSchema", () => {
  it("accepts verseText only and rejects extras/missing", () => {
    expect(
      favoritePatchSchema.safeParse({ verseText: "updated" }).success
    ).toBe(true);
    expect(favoritePatchSchema.safeParse({}).success).toBe(false);
    expect(
      favoritePatchSchema.safeParse({ verseText: "x".repeat(2001) }).success
    ).toBe(false);
  });
});

describe("noteCreateSchema", () => {
  const valid = { book: "John", chapter: 3, verse: 16, content: slateString };

  it("accepts Slate content as a JSON string or node array", () => {
    expect(noteCreateSchema.safeParse(valid).success).toBe(true);
    expect(
      noteCreateSchema.safeParse({
        ...valid,
        content: [{ type: "paragraph", children: [{ text: "hi" }] }],
      }).success
    ).toBe(true);
  });

  it("rejects invalid book/chapter/verse", () => {
    expect(noteCreateSchema.safeParse({ ...valid, book: "" }).success).toBe(
      false
    );
    expect(
      noteCreateSchema.safeParse({ ...valid, chapter: "3" }).success
    ).toBe(false);
    expect(noteCreateSchema.safeParse({ ...valid, verse: 0 }).success).toBe(
      false
    );
    expect(noteCreateSchema.safeParse({ ...valid, verse: 1.5 }).success).toBe(
      false
    );
  });
});

describe("noteContentSchema", () => {
  it("rejects non-Slate strings and oversized content", () => {
    expect(noteContentSchema.safeParse("just text").success).toBe(false);
    expect(noteContentSchema.safeParse("{}").success).toBe(false);
    expect(noteContentSchema.safeParse(JSON.stringify([1, 2])).success).toBe(
      false
    );
    const huge = JSON.stringify([
      { type: "paragraph", children: [{ text: "x".repeat(60_000) }] },
    ]);
    expect(noteContentSchema.safeParse(huge).success).toBe(false);
  });

  it("rejects overly deep node structures", () => {
    let node: Record<string, unknown> = { text: "deep" };
    for (let i = 0; i < 15; i++) node = { children: [node] };
    expect(noteContentSchema.safeParse(JSON.stringify([node])).success).toBe(
      false
    );
  });
});

describe("notePatchSchema", () => {
  it("requires content", () => {
    expect(notePatchSchema.safeParse({ content: slateString }).success).toBe(
      true
    );
    expect(notePatchSchema.safeParse({}).success).toBe(false);
  });
});

describe("signupSchema", () => {
  const valid = { email: "a@b.com", password: "password1" };

  it("accepts a valid signup", () => {
    expect(
      signupSchema.safeParse({ ...valid, username: "user" }).success
    ).toBe(true);
  });

  it("rejects bad email, short password, and oversized username", () => {
    expect(signupSchema.safeParse({ ...valid, email: "nope" }).success).toBe(
      false
    );
    expect(
      signupSchema.safeParse({ ...valid, password: "short" }).success
    ).toBe(false);
    expect(
      signupSchema.safeParse({ ...valid, password: "x".repeat(201) }).success
    ).toBe(false);
    expect(
      signupSchema.safeParse({ ...valid, username: "u".repeat(51) }).success
    ).toBe(false);
  });
});

describe("conversationIdSchema / conversationListQuerySchema", () => {
  it("accepts cuid ids and rejects malformed ones", () => {
    expect(conversationIdSchema.safeParse(CUID).success).toBe(true);
    expect(conversationIdSchema.safeParse("not-a-cuid").success).toBe(false);
    expect(conversationIdSchema.safeParse(123).success).toBe(false);
  });

  it("parses list query params with a 20-item cap", () => {
    expect(
      conversationListQuerySchema.safeParse({ cursor: CUID, limit: "20" })
        .success
    ).toBe(true);
    expect(
      conversationListQuerySchema.safeParse({ cursor: "bad" }).success
    ).toBe(false);
    expect(
      conversationListQuerySchema.safeParse({ limit: "21" }).success
    ).toBe(false);
    expect(
      conversationListQuerySchema.safeParse({ limit: "abc" }).success
    ).toBe(false);
    expect(conversationListQuerySchema.safeParse({}).success).toBe(true);
  });
});

describe("intParam", () => {
  it("parses positive integers and rejects everything else", () => {
    expect(intParam("5")).toBe(5);
    expect(intParam("007")).toBe(7);
    expect(intParam("0")).toBeUndefined();
    expect(intParam("-3")).toBeUndefined();
    expect(intParam("2.5")).toBeUndefined();
    expect(intParam("abc")).toBeUndefined();
    expect(intParam("")).toBeUndefined();
    expect(intParam(null)).toBeUndefined();
  });
});
