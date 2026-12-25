import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addFavoriteVerse,
  getFavoriteVerses,
  makeLocalApiRequest,
} from "./backendApi";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("makeLocalApiRequest", () => {
  it("returns parsed JSON on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }))
    );
    await expect(makeLocalApiRequest("/api/x")).resolves.toEqual({ ok: true });
  });

  it("throws the server's { error } message with the status attached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(400, { error: "Invalid body" }))
    );
    const err = await makeLocalApiRequest("/api/x", "POST", {}).catch(
      (e: unknown) => e
    );
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Invalid body");
    expect((err as Error & { status?: number }).status).toBe(400);
  });

  it("falls back to the raw body / status text for non-JSON errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("upstream exploded", { status: 502 })
      )
    );
    await expect(makeLocalApiRequest("/api/x")).rejects.toThrow(
      "upstream exploded"
    );

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 503 }))
    );
    await expect(makeLocalApiRequest("/api/x")).rejects.toThrow(
      "API Error: 503"
    );
  });

  it("throws when a 200 response is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>", { status: 200 }))
    );
    await expect(makeLocalApiRequest("/api/x")).rejects.toThrow(
      "Expected JSON"
    );
  });

  it("converts ISO date strings into Date objects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          verses: [
            {
              id: "f1",
              book: "John",
              chapter: 3,
              verseNumber: 16,
              verseText: "text",
              createdAt: "2026-01-02T03:04:05.000Z",
            },
          ],
        })
      )
    );
    const data = await getFavoriteVerses();
    expect(data.verses[0].createdAt).toBeInstanceOf(Date);
    expect(data.verses[0].createdAt.toISOString()).toBe(
      "2026-01-02T03:04:05.000Z"
    );
  });
});

describe("endpoint helpers", () => {
  it("builds filtered query strings for favorites", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(jsonResponse(200, { verses: [] })));
    vi.stubGlobal("fetch", fetchMock);

    await getFavoriteVerses({ book: "John", chapter: 3 });
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toBe("/api/favorites?book=John&chapter=3");

    await addFavoriteVerse({
      book: "John",
      chapter: 3,
      verseNumber: 16,
      verseText: "For God so loved",
    });
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      book: "John",
      chapter: 3,
      verseNumber: 16,
      verseText: "For God so loved",
    });
  });
});
