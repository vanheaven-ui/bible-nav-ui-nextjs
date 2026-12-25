/* eslint-disable no-console -- CLI verification script; stdout is the output. */
// Layout verification: run against a production server (pnpm start).
// Usage: node scripts/measure-layout.mjs [baseUrl]
// Checks per route x viewport: horizontal overflow, BackButton chip vs
// first-content clearance, chapter page single-scroll, footer visibility.
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:3000";

const ROUTES = [
  "/",
  "/books",
  "/books/Genesis",
  "/books/Genesis/1",
  "/search",
  "/favorites",
  "/login",
  "/definitely-not-a-page",
];

const VIEWPORTS = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [844, 390], // landscape phone
  [1024, 768],
  [1280, 800],
  [1920, 1080],
];

const browser = await chromium.launch();
const problems = [];

for (const [w, h] of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "networkidle" });
    const m = await page.evaluate(() => {
      const doc = document.documentElement;
      const chip = document.querySelector('button[title="Go Back"]');
      const chipRect = chip?.closest("div.absolute")?.getBoundingClientRect();
      // First visible content block below the header: first h1/h2/main child
      // with a non-zero rect, excluding the chip itself.
      let contentTop = Infinity;
      for (const el of document.querySelectorAll("h1,h2,main,article,section")) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top < contentTop && r.top > 40) contentTop = r.top;
      }
      const footer = document.querySelector("footer");
      const footerRect = footer?.getBoundingClientRect();
      return {
        hScroll: doc.scrollWidth - doc.clientWidth,
        chipBottom: chipRect ? Math.round(chipRect.bottom) : null,
        contentTop: contentTop === Infinity ? null : Math.round(contentTop),
        docScrollable:
          doc.scrollHeight - doc.clientHeight > 2 ? "yes" : "no",
        footerVisible:
          footerRect && footerRect.top < window.innerHeight ? "yes" : "no",
      };
    });
    const tag = `${route} @${w}x${h}`;
    if (m.hScroll > 1) problems.push(`${tag}: horizontal overflow +${m.hScroll}px`);
    if (m.chipBottom != null && m.contentTop != null && m.contentTop < m.chipBottom - 1)
      problems.push(`${tag}: content top ${m.contentTop} above chip bottom ${m.chipBottom}`);
    if (route === "/books/Genesis/1" && m.docScrollable === "yes")
      problems.push(`${tag}: chapter page document scrolls (double scrollbar)`);
    console.log(
      `${tag.padEnd(34)} hScroll=${m.hScroll} chipBottom=${m.chipBottom} contentTop=${m.contentTop} docScroll=${m.docScrollable} footer=${m.footerVisible}`
    );
  }
  await page.close();
}

await browser.close();
console.log(problems.length ? `\nPROBLEMS:\n${problems.join("\n")}` : "\nAll checks passed.");
process.exit(problems.length ? 1 : 0);
