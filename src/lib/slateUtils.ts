import { Descendant, Node } from "slate";

export function getPlainText(content: Descendant[]): string {
  if (!content) return "";
  return content.map((node) => Node.string(node)).join(" ");
}
