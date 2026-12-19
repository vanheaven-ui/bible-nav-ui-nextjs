import { siteUrl } from "./siteUrl";

// "<verse text> — <Book> <ch>:<v>" — the canonical share/copy payload.
export function formatVerseShareText(
  verseText: string,
  book: string,
  chapter: number,
  verseNumber: number
): string {
  return `${verseText.trim()} — ${book} ${chapter}:${verseNumber}`;
}

// Absolute canonical URL for a verse deep-link (#verse-N is handled by the
// chapter page alongside ?verse=N).
export function buildVerseUrl(
  book: string,
  chapter: number,
  verseNumber: number
): string {
  return `${siteUrl()}/books/${encodeURIComponent(book)}/${chapter}#verse-${verseNumber}`;
}

// Clipboard with a legacy execCommand fallback for non-secure contexts.
// Resolves false when every path fails so callers can show an error.
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
