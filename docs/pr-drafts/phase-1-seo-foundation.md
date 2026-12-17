# Ship kit: phase-1-seo-foundation

Branch: phase-1/seo-foundation   (base: develop)

## What & why

PLAN item 1.1 — SEO foundation so pages are indexable and shareable.

- Root metadata: title template `%s · Bible Nav`, real description/keywords,
  `metadataBase`, OpenGraph + Twitter cards, canonical URLs.
- Site URL resolution: `NEXT_PUBLIC_SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL`
  → `http://localhost:3000` (new `src/lib/siteUrl.ts`, server-only).
- `sitemap.ts`: home, /books, /search, all 66 book pages, all ~1,189 chapter
  URLs from static `BOOK_CHAPTERS` (verified against the live API). No network
  calls at build time.
- `robots.ts`: allow all; disallow `/api/`, `/favorites`, `/login`, `/signup`;
  points to sitemap.
- `manifest.ts` + `icon.svg`: theme colors (#6b705c olive, #f9f5e7 parchment,
  #d4af37 gold).
- `generateMetadata` via small **server** `layout.tsx` files in
  `books/[bookName]` and `books/[bookName]/[chapterNumber]` — pages stay client
  components (conversion is PLAN 1.2). Titles/descriptions/canonical/OG per
  book and chapter.
- JSON-LD `Chapter`/`Book` on chapter pages (name, url, isPartOf, position only —
  no verse text; verse-level markup waits for 1.2).
- `/favorites` gets `noindex` via a tiny server layout (no page change needed;
  notes has no page).
- `.env.example`: added `NEXT_PUBLIC_SITE_URL`.

## How verified

- `pnpm lint` — 0 errors (4 pre-existing warnings, unchanged)
- `pnpm typecheck` — pass
- `pnpm test` — 25/25 pass
- `pnpm build` — pass; `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`,
  `/icon.svg` all generated as static routes
- Chapter counts verified against live Bible SuperSearch API (66 books)

## Manual verification

- `next dev` → view-source on `/books/John/3`: check `<title>John 3 · Bible
  Nav</title>`, meta description, canonical, OG tags, and the `ld+json` script.
- `/sitemap.xml` lists ~1,192 URLs with correct `%20` encoding for multi-word
  books (e.g. `/books/1%20Timothy/1`).
- `/robots.txt` disallows `/api/`, `/favorites`, `/login`, `/signup`.
- `/favorites` HTML contains `<meta name="robots" content="noindex...">`.
- Set `NEXT_PUBLIC_SITE_URL` in Vercel env to the production domain so
  canonicals/sitemap use it (falls back to `VERCEL_PROJECT_PRODUCTION_URL`).

## Checklist

- [x] Scope matches PLAN 1.1 only; no page logic/UI changes
- [x] No new dependencies
- [x] `.env.example` updated
- [ ] Reviewer sign-off

## Ship kit

```
git add -- .env.example docs/PLAN.md docs/pr-drafts/phase-1-seo-foundation.md src/app/layout.tsx src/app/icon.svg src/app/sitemap.ts src/app/robots.ts src/app/manifest.ts "src/app/books/[bookName]/layout.tsx" "src/app/books/[bookName]/[chapterNumber]/layout.tsx" src/app/favorites/layout.tsx src/lib/siteUrl.ts src/lib/bibleApi.ts
git commit -m "feat(seo): metadata, sitemap, robots, manifest, JSON-LD (PLAN 1.1)" -m "Server layouts provide generateMetadata for book/chapter routes without converting client pages. Static canonical book list drives sitemap with zero build-time network calls."
git push -u origin phase-1/seo-foundation
```

**PR title:** `feat(seo): metadata, sitemap, robots, manifest, JSON-LD (PLAN 1.1)`
**Base branch:** `develop`
