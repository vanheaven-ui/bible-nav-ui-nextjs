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
