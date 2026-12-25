# Ship kit: phase-0-bugfixes-and-cleanup

Branch: phase-0/bugfixes-and-cleanup   (base: develop)

## What changed

- `useVerse.ts` + `bibleApi.ts`: abort `signal` now passed through
  `fetchVerseOfTheDay` → `fetchJson` (was created but never used).
  Post-review fix: a superseded/aborted fetch returns early and never
  writes state; the success path clears stale errors; `finally` skips
  `setLoading` when aborted; `fetchJson` no longer `console.error`s
  caller-initiated aborts.
- `bibleApi.ts`: reference detection rewritten — `isBibleReference()` builds the
  pattern from the canonical `BOOK_ORDER` (66 names) + aliases ("Psalm",
  "Song of Songs"), so "1 Corinthians 13:4", "Song of Solomon 2:1" etc. route
  to reference lookup. Exported for tests. Aliases ("Psalm", "Song of Songs")
  are normalized to canonical names before calling bible-api.com.
- `bibleApi.ts`: `BOOK_ORDER` + `isOldTestamentBook()` — OT/NT split by
  canonical book name, no longer `Number(b.id)`; unknown names → NT side.
  `books/page.tsx` uses it.
- Deleted `src/components/VerseItem.tsx` (unreferenced) and dead
  `loginUser`/`AuthResponse` in `backendApi.ts` (`signupUser` kept — used by
  signup page). `scripts/sync-google-users.js` was already removed earlier.
- Font conflict: dropped the "Inter" reference in `globals.css`; Montserrat is
  applied via `next/font` `className` on `<body>` (no CSS var needed).
- Added `vitest` (approved) + `vitest.config.mts` (resolves `@/` → `src/`) +
  tests: `src/lib/bibleApi.test.ts` (24 tests: reference detection, OT/NT
  classification) and `src/hooks/useVerse.test.ts` (regression: refresh while
  a fetch is in flight shows no error). `test` script → `vitest run`.
- `docs/PLAN.md`: 0.2 marked merged, 0.3 marked implemented.
- `docs/AUDIT.md`: corrected finding #8 — `signupUser` is live
  (`src/app/signup/page.tsx`), not dead code.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 25/25 pass
- `pnpm build` — pass (Next 15.5.29)

## ID-shape resolution

Verified live: `api.biblesupersearch.com/api/books` returns numeric `id` 1–66,
so the old `Number(b.id)` worked — but classification now uses the canonical
`BOOK_ORDER` name list instead, so it no longer depends on API id semantics.

## Manual verification (preview)

- Search "1 Corinthians 13:4" and "Song of Solomon 2:1" → reference results
- `/books` page: OT and NT sections still populated correctly
- Homepage verse-of-day still loads; fonts render as Montserrat
- Refresh verse-of-day button → new verse, no spurious error

## Notes for reviewer

- Reference regex matches full book names + 2 aliases; it is intentionally
  stricter than the old pattern — abbreviations and compact forms
  ("1 Cor 13:4", "Jn 3:16", "1Cor 13:4", "John3:16") no longer match and fall
  back to keyword search.
- `useVerse.test.ts` drives the hook with a minimal React-primitive harness
  (no DOM test libs in this repo); it reproduces the abort-then-refresh race.
- `User` interface in backendApi still exported (may be used later); unused
  exports don't fail lint.

## Commands

```
git add -- docs/AUDIT.md docs/PLAN.md package.json pnpm-lock.yaml vitest.config.mts src/app/books/page.tsx src/app/globals.css src/app/layout.tsx src/components/VerseItem.tsx src/hooks/useVerse.ts src/hooks/useVerse.test.ts src/lib/backendApi.ts src/lib/bibleApi.ts src/lib/bibleApi.test.ts
git commit -m "fix: verse abort signal, multi-word reference search, OT/NT split, font conflict, dead code" -m "Adds vitest with regression tests for reference detection, testament classification, and the verse-refresh abort race."
git push -u origin phase-0/bugfixes-and-cleanup
```

## PR

**Title:** `fix: bug fixes and dead-code cleanup (PLAN 0.3)`

**Base:** `develop`

**Description:**

```markdown
## What & why
Implements docs/PLAN.md → 0.3. Fixes the unused abort signal (including the
superseded-fetch state race found in review), multi-word book reference
search, fragile OT/NT id-based split, Inter/Montserrat font conflict;
removes dead code; adds vitest + first regression tests.

## How verified
- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 25/25 · pnpm build: pass
- API id shape verified live (numeric 1–66); split now uses canonical names
- New regression test: refresh while a verse fetch is in flight → no error

## Notes
- Reference detection now requires full canonical book names; abbreviations
  ("1 Cor 13:4", "Jn 3:16") fall back to keyword search.

## Checklist
- [x] One PLAN item; scope respected
- [x] Regression tests for regex + OT/NT split + abort race
- [x] No auth/schema/API-route/UI-design changes
- [ ] Manual: reference search + /books on preview
- [ ] Reviewer sign-off
```
