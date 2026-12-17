# Ship kit: phase-1-verse-of-day-ssr

Branch: phase-1/verse-of-day-ssr   (base: develop)

## What changed

- `src/lib/bibleApi.ts`:
  - `fetchJson`/`fetchVerseOfTheDay` accept an optional `timeoutMs`.
  - `VERSE_OF_DAY_FALLBACK` — 30 public-domain (KJV) verses.
  - `verseOfDayFallback(date)` — deterministic day-of-year picker.
  - `fetchVerseOfTheDayServer()` — upstream fetch with 5s timeout; on
    failure/empty payload returns the fallback so first load never errors.
- `src/app/page.tsx` — async server component; awaits
  `fetchVerseOfTheDayServer()` (revalidate 86400 via `fetchJson`) and passes
  the verse to the card.
- `src/components/VerseOfDayCard.tsx` — accepts `initialVerse` prop.
- `src/hooks/useVerse.ts` — accepts optional `initialVerse`; when present,
  first-load effect records it in `verseStore` (same net `hasNewVerse`
  semantics as a successful fetch) and skips the client fetch entirely.
  Refresh (`fetchTrigger > 0`) still fetches with the 0.3 abort-race fix.
- `verseStore` kept — `Navbar` still reads `hasNewVerse`.
- `src/lib/bibleApi.test.ts` — +6 tests: picker determinism/cycling/list
  membership, fallback on fetch rejection, fallback on empty payload, API
  passthrough on success.
- `docs/PLAN.md`: 1.2 merged, 1.3 marked implemented.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 31/31 pass (6 new)
- `pnpm build` — pass. `/` → `○` static, **Revalidate 1d** (ISR, not dynamic);
  verse text is in the prerendered HTML.

## Manual verification (preview/local)

- View-source `/` → verse text + reference present without JS.
- Network tab on load → **no** call to `beta.ourmanna.com` on first paint.
- Candle/"Find Verse" button only appears on error/no-verse states; refresh
  still works and abort-race behavior unchanged.
- Simulate API failure (block ourmanna.com) → fallback verse shows, no error.

## Notes for reviewer

- Fallback verses are KJV while the API returns WEB — version label shows
  "KJV" so it's honest; only used when upstream fails.
- Server timeout is 5s (was 8s global); client refresh keeps 8s.
- `hasNewVerse` Navbar dot semantics preserved via `setLastUpdated` on mount.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-1-verse-of-day-ssr.md src/app/page.tsx src/components/VerseOfDayCard.tsx src/hooks/useVerse.ts src/lib/bibleApi.ts src/lib/bibleApi.test.ts
git commit -m "feat(home): server-render verse of the day with static fallback (PLAN 1.3)" -m "Homepage fetches the verse server-side (daily revalidate, 5s timeout) and falls back to a 30-verse day-of-year list so first load never errors. Client refresh remains as progressive enhancement; no client fetch on first load."
git push -u origin phase-1/verse-of-day-ssr
```

## PR

**Title:** `feat(home): SSR verse of the day + static fallback (PLAN 1.3)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 1.3. The verse of the day is now fetched on the
server (revalidate 86400) so the homepage HTML contains today's verse and
there is no client fetch waterfall. Upstream failures fall back to a static
30-verse list picked by day of year, so the card never errors on first load.
Client refresh stays as progressive enhancement.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 31/31 · pnpm build: pass
- Build: / → static, Revalidate 1d; verse in prerendered HTML
- New tests: day-of-year picker determinism/cycling, fallback on API
  failure/empty payload, API passthrough
- Manual: view-source verse, no ourmanna.com call on first load, refresh works

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id (N/A)
- [x] Server Components by default; `"use client"` minimal (verse card island)
- [x] Docs updated (PLAN.md)
- [x] No new dependencies (verseStore kept — Navbar uses hasNewVerse)
- [ ] Reviewer sign-off

## Notes for reviewer

- Fallback verses are KJV (version labeled); upstream returns WEB
- Server timeout 5s; client refresh unchanged at 8s with abort-race fix
- hasNewVerse Navbar indicator semantics preserved
```
