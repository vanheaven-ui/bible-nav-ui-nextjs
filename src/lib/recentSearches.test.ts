import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  RECENT_SEARCHES_MAX,
} from "./recentSearches";

function stubStorage(impl?: Partial<Storage>) {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => [...store.keys()][i] ?? null,
    removeItem: (k: string) => void store.delete(k),
    setItem: (k: string, v: string) => void store.set(k, v),
    ...impl,
  };
  vi.stubGlobal("localStorage", storage);
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recentSearches", () => {
  it("returns empty array when storage is unavailable", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(getRecentSearches()).toEqual([]);
    expect(() => addRecentSearch("John 3:16")).not.toThrow();
    expect(() => clearRecentSearches()).not.toThrow();
  });

  it("stores searches newest-first, deduplicated case-insensitively", () => {
    stubStorage();
    addRecentSearch("John 3:16");
    addRecentSearch("love");
    addRecentSearch("john 3:16");
    expect(getRecentSearches()).toEqual(["john 3:16", "love"]);
  });

  it("caps the list at the max", () => {
    stubStorage();
    for (let i = 1; i <= RECENT_SEARCHES_MAX + 3; i++) {
      addRecentSearch(`query ${i}`);
    }
    const recents = getRecentSearches();
    expect(recents).toHaveLength(RECENT_SEARCHES_MAX);
    expect(recents[0]).toBe(`query ${RECENT_SEARCHES_MAX + 3}`);
    expect(recents).not.toContain("query 1");
  });

  it("ignores empty queries", () => {
    stubStorage();
    addRecentSearch("   ");
    expect(getRecentSearches()).toEqual([]);
  });

  it("survives corrupted stored data", () => {
    const store = stubStorage();
    store.set("bible-nav:recent-searches", "{not json");
    expect(getRecentSearches()).toEqual([]);
    store.set("bible-nav:recent-searches", JSON.stringify([1, "ok", null]));
    expect(getRecentSearches()).toEqual(["ok"]);
  });

  it("clear removes stored searches", () => {
    stubStorage();
    addRecentSearch("John 3:16");
    clearRecentSearches();
    expect(getRecentSearches()).toEqual([]);
  });
});
