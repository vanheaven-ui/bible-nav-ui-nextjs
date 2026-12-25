# Ship kit: phase-1-server-components-2

Branch: phase-1/server-components-2   (base: develop)

**Context:** PLAN 1.2 was split — PR 1 (`phase-1/server-components`) covered
the books segment; this PR covers the deferred homepage + search conversion.

## What changed

- `src/app/page.tsx` → server component. Hero heading renders statically;
  interactive parts extracted to client islands:
  - `src/components/VerseOfDayCard.tsx` (new) — verse-of-day card +
    `useVerse` + candle-flicker refresh, moved verbatim (verse SSR is item
    1.3, untouched here).
  - `src/components/HomeFeatures.tsx` (new) — CTA scroll button + feature
    cards grid + `useAuthStore` filter ("Quick Search" still auth-gated in
    UI, behavior unchanged).
- `src/app/search/page.tsx` → server component. Reads `searchParams.q`;
  when present, fetches `searchBibleVerses` server-side and passes
  `initialQuery`/`initialResults`/`initialError` to the client island —
  `?q=` links render results without JS.
- `src/components/SearchExplorer.tsx` (new, `"use client"`) — entire previous
  search UI (debounced fetch, results grid, scroll-to-results, back-to-top).
  Skips its first fetch when the query matches the server-rendered `?q=`.
  Note: the old redundant `chapterVerseMatch` branch (both arms called the
  same function) was collapsed — behavior identical.
- `src/app/search/loading.tsx` + `src/app/search/error.tsx` (new) — skeleton
  and accessible error boundary (`role="alert"`, reset + home link).
- `docs/PLAN.md`: 1.2 marked implemented across both branches.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 25/25 pass
- `pnpm build` — pass. `/` → `○` static; `/search` → `ƒ` dynamic
  (searchParams + uncached search fetch — expected).

## Manual verification (preview/local)

- Homepage: hero + feature cards render; verse card still loads client-side
  (unchanged until 1.3); "Quick Search" card only shows when signed in;
  "Explore Your Journey" scrolls to features.
- `/search` (no query): compass header, input, hint text — same as before.
- `/search?q=john+3` and `/search?q=love`: results render in SSR HTML
  (view-source); typing a new query still debounces and updates.
- Verse click → `/books/<book>/<chapter>?verse=N` deep-link still works.
- Search loading skeleton + error boundary present.

## Notes for reviewer

- Homepage stays `○` static because the verse card is still a client fetch —
  item 1.3 makes it SSR with daily revalidate + fallback.
- `/search` is dynamic by nature (per-query results); `?q=` SSR is a
  progressive enhancement, not SEO-critical (search pages usually noindexed
  anyway — not changed here).
- No design changes; markup/classes copied verbatim into the islands.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-1-server-components-2.md src/app/page.tsx src/app/search src/components/VerseOfDayCard.tsx src/components/HomeFeatures.tsx src/components/SearchExplorer.tsx
git commit -m "feat: server-render homepage and search pages (PLAN 1.2, part 2)" -m "Homepage hero/features render statically with verse card and auth-gated feature filter as client islands. Search reads ?q= server-side and renders results without JS; client island skips its duplicate first fetch. Adds search loading/error boundaries."
git push -u origin phase-1/server-components-2
```

## PR

**Title:** `feat: server-render homepage and search (PLAN 1.2, part 2)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Completes docs/PLAN.md → 1.2 (part 2 — books segment shipped in
phase-1/server-components). Homepage and search become server components:
hero/features render statically, verse-of-day card and auth-gated feature
filter are small client islands (verse SSR is item 1.3), and /search?q=...
server-renders results so shared links show verses without JS.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 25/25 · pnpm build: pass
- Build: / → static; /search → dynamic (per-query, expected)
- Manual: homepage islands, /search?q= SSR results, debounced search, verse deep-links

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id (N/A)
- [x] Server Components by default; `"use client"` minimal (3 islands)
- [x] Docs updated (PLAN.md)
- [x] No new dependencies
- [ ] Reviewer sign-off

## Notes for reviewer

- Verse-of-day card intentionally still client-fetches — item 1.3 adds SSR
  + fallback next
- /search stays dynamic (ƒ); ?q= SSR is progressive enhancement
- Collapsed a redundant if/else in the old search fetch (both branches were
  identical) — no behavior change
```
