# Ship kit: phase-1-seo-foundation

Branch: phase-1/seo-foundation   (base: develop)

## What changed

- `src/app/layout.tsx`: root metadata — title template `%s · Bible Nav`, real
  description/keywords, `metadataBase`, OpenGraph + Twitter cards, canonical
  URLs via `siteUrl()`.
- `src/lib/siteUrl.ts` (new): `NEXT_PUBLIC_SITE_URL` →
  `VERCEL_PROJECT_PRODUCTION_URL` → `http://localhost:3000` (server-only).
- `src/app/sitemap.ts` (new): home, /books, /search, all 66 book pages, all
  ~1,189 chapter URLs from static `BOOK_CHAPTERS` in `bibleApi.ts` (verified
  against the live API). No network calls at build time; `encodeURIComponent`
  matches real routes.
- `src/app/robots.ts` (new): allow all; disallow `/api/`, `/favorites`,
  `/login`, `/signup`; sitemap pointer.
- `src/app/manifest.ts` + `src/app/icon.svg` (new): theme colors
  (#6b705c olive, #f9f5e7 parchment, #d4af37 gold).
- `src/app/books/[bookName]/layout.tsx` (new, server): `generateMetadata` —
  title/description/canonical/OG per book; unknown book names degrade
  gracefully.
- `src/app/books/[bookName]/[chapterNumber]/layout.tsx` (new, server):
  `generateMetadata` per chapter + JSON-LD `Chapter`/`Book` (name, url,
  isPartOf, position only — no verse text; verse-level markup waits for 1.2).
- `src/app/favorites/layout.tsx` (new, server): `noindex`/`nofollow` — no page
  change needed; notes has no page.
- `.env.example`: added `NEXT_PUBLIC_SITE_URL`.
- `docs/PLAN.md`: 0.4 marked merged, 1.1 marked implemented.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings, unchanged)
- `pnpm typecheck` — pass
- `pnpm test` — 25/25 pass
- `pnpm build` — pass; `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`,
  `/icon.svg` all generated as static routes
- Chapter counts verified against live Bible SuperSearch API (66 books)

## Manual verification (preview/local)

- `next dev` → view-source on `/books/John/3`: `<title>John 3 · Bible Nav</title>`,
  meta description, canonical, OG tags, `ld+json` script.
- `/sitemap.xml` lists ~1,192 URLs with correct `%20` encoding for multi-word
  books (e.g. `/books/1%20Timothy/1`).
- `/robots.txt` disallows `/api/`, `/favorites`, `/login`, `/signup`.
- `/favorites` HTML contains `<meta name="robots" content="noindex...">`.
- Set `NEXT_PUBLIC_SITE_URL` in Vercel env to the production domain so
  canonicals/sitemap use it (falls back to `VERCEL_PROJECT_PRODUCTION_URL`).

## Notes for reviewer

- Pages remain client components — `generateMetadata` lives in sibling server
  `layout.tsx` files; conversion is PLAN 1.2.
- `noindex` added only to `/favorites`; login/signup covered by robots
  disallow.
- JSON-LD intentionally omits verse text — no verse fetching at build/render.

## Commands

```
git add -- .env.example docs/PLAN.md docs/pr-drafts/phase-1-seo-foundation.md src/app/layout.tsx src/app/icon.svg src/app/sitemap.ts src/app/robots.ts src/app/manifest.ts "src/app/books/[bookName]/layout.tsx" "src/app/books/[bookName]/[chapterNumber]/layout.tsx" src/app/favorites/layout.tsx src/lib/siteUrl.ts src/lib/bibleApi.ts
git commit -m "feat(seo): metadata, sitemap, robots, manifest, JSON-LD (PLAN 1.1)" -m "Server layouts provide generateMetadata for book/chapter routes without converting client pages. Static canonical book list drives sitemap with zero build-time network calls."
git push -u origin phase-1/seo-foundation
```

## PR

**Title:** `feat(seo): metadata, sitemap, robots, manifest, JSON-LD (PLAN 1.1)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 1.1. Makes pages indexable and shareable without
converting client pages: root metadata (title template, description,
keywords, OG/Twitter, canonical), sitemap (~1,192 URLs from a static
canonical book list — no build-time network), robots (disallow api/auth/
private pages), manifest + icon, per-book and per-chapter generateMetadata
via server layouts, JSON-LD Book/Chapter on chapter pages, and noindex on
/favorites.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 25/25 · pnpm build: pass
- /robots.txt, /sitemap.xml, /manifest.webmanifest, /icon.svg all generated
- Chapter counts verified against live Bible SuperSearch API (66 books)
- Manual: view-source /books/John/3 for title/meta/canonical/OG/JSON-LD;
  check sitemap encoding and robots disallows

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id (N/A —
  no API/query changes)
- [x] Server Components by default; `"use client"` minimal (no client changes)
- [x] Docs updated (PLAN.md status, .env.example)
- [x] No new dependencies
- [ ] Reviewer sign-off

## Notes for reviewer

- Pages remain client components — generateMetadata lives in sibling server
  layout.tsx files; conversion is PLAN 1.2
- Canonicals/sitemap/robots derive from NEXT_PUBLIC_SITE_URL (falls back to
  VERCEL_PROJECT_PRODUCTION_URL on Vercel, then localhost); set the explicit
  var to the production domain
- JSON-LD omits verse text; verse-level markup waits for 1.2
```
