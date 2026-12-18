// Recent searches persisted in localStorage. All access is guarded —
// storage may be unavailable (private mode, SSR, quota) and must never throw.

const STORAGE_KEY = "bible-nav:recent-searches";
export const RECENT_SEARCHES_MAX = 5;

function readRaw(): string[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string" && v.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function getRecentSearches(): string[] {
  return readRaw().slice(0, RECENT_SEARCHES_MAX);
}

export function addRecentSearch(query: string): void {
  const trimmed = query.trim();
  if (!trimmed) return;
  try {
    const next = [
      trimmed,
      ...readRaw().filter((q) => q.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, RECENT_SEARCHES_MAX);
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full/blocked — recent searches are best-effort only.
  }
}

export function clearRecentSearches(): void {
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
