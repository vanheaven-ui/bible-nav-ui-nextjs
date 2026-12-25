// Writes a markdown score table to $GITHUB_STEP_SUMMARY from the LHCI
// filesystem reports in .lighthouseci/. No-op locally (env var unset).
import { readdirSync, readFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const summaryPath = process.env.GITHUB_STEP_SUMMARY;
if (!summaryPath) {
  console.warn("GITHUB_STEP_SUMMARY not set — skipping summary.");
  process.exit(0);
}

const dir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  ".lighthouseci"
);
const files = readdirSync(dir).filter(
  (f) => f.endsWith(".json") && f !== "manifest.json"
);

const CATEGORIES = [
  ["performance", "Perf"],
  ["accessibility", "A11y"],
  ["best-practices", "BP"],
  ["seo", "SEO"],
];

const median = (values) => {
  const sorted = values.filter((v) => v != null).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};

const byUrl = new Map();
for (const file of files) {
  const lhr = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
  const rawUrl = lhr.finalDisplayedUrl || lhr.requestedUrl;
  if (!rawUrl) continue; // e.g. assertion-results.json
  const url = new URL(rawUrl);
  const key = url.pathname === "/" ? "/" : url.pathname.replace(/\/$/, "");
  if (!byUrl.has(key)) {
    byUrl.set(key, Object.fromEntries(CATEGORIES.map(([id]) => [id, []])));
  }
  const row = byUrl.get(key);
  for (const [id] of CATEGORIES) row[id].push(lhr.categories[id]?.score);
}

const lines = [
  "## Lighthouse CI scores (desktop, median of 3)",
  "",
  "| Page | " + CATEGORIES.map(([, label]) => label).join(" | ") + " |",
  "| --- |" + CATEGORIES.map(() => " --- |").join(""),
];
for (const [page, row] of [...byUrl.entries()].sort()) {
  const cells = CATEGORIES.map(([id]) => {
    const value = median(row[id]);
    return value == null ? "n/a" : value.toFixed(2);
  });
  lines.push(`| \`${page}\` | ${cells.join(" | ")} |`);
}
lines.push("");

appendFileSync(summaryPath, lines.join("\n"));
console.warn(lines.join("\n"));
