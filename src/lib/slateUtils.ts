import { Descendant, Node } from "slate";

export function getPlainText(content: Descendant[]): string {
  if (!content) return "";
  return content.map((node) => Node.string(node)).join(" ");
}

// True when the editor content has no user-visible text (empty paragraph,
// whitespace-only, or missing content).
export function isSlateContentEmpty(content: Descendant[] | null | undefined) {
  return getPlainText(content ?? []).trim() === "";
}

// Converts a stored note's `content` (a JSON string or array of Slate nodes,
// as saved by the notes API) into plain text. Non-Slate values yield "".
export function noteContentToPlainText(raw: unknown): string {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return raw.trim();
    }
  }
  if (Array.isArray(value)) {
    return getPlainText(value as Descendant[]);
  }
  return "";
}
