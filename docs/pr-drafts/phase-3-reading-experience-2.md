# Ship kit: phase-3-reading-experience-2

Branch: phase-3/reading-experience-2   (base: develop)

## What changed

- `src/lib/verseShare.ts` (new) — `formatVerseShareText` ("<text> —
  <Book> <ch>:<v>"), `buildVerseUrl` (absolute canonical URL via
  `siteUrl()` + `#verse-N`), `copyTextToClipboard` (navigator.clipboard
  with execCommand fallback for non-secure contexts).
- `src/components/VerseCard.tsx` — Copy + Share icon buttons in the card
  header (real `<button>`s, aria-labels, visible focus ring, stopPropagation
  so they don't open the verse panel). Copy → verse text; Share → Web Share
  API when available, else copies the verse link. Inline `role="status"`
  message ("Copied" / "Link copied" / "Copy failed") for ~2s. New props
  `bookName`/`chapterNumber` (stable strings — memoization unaffected);
  handlers are self-contained inside the card, no new callback props.
- `src/components/ReadingProgress.tsx` (new) — thin gold bar fixed to the
  top of the viewport, driven by the chapter's own scroll container
  (`scrollRef`) via passive scroll listener + ResizeObserver + resize.
  `aria-hidden`, `pointer-events-none`, `motion-reduce:transition-none`,
  no layout shift.
- `src/components/ChapterVersesClient.tsx` — `scrollContainerRef` on the
  verse scroll container, renders `<ReadingProgress>`, passes
  `bookName`/`chapterNumber` to each `VerseCard`.
- `src/app/favorites/page.tsx` (3.3 review fix only) — delete-confirm row
  now autofocuses **Cancel** (was the destructive Remove); failed delete
  reinserts the verse at its original index instead of appending.

## Scope notes

- Chapter route stays `●` ISR; verse text still in server HTML; guests
  unaffected (copy/share need no session).
- `toggleFavorite` untouched — no identity/memoization regression.
- Search, notes/favorites behavior (beyond the review fix), API routes,
  auth, schema, tokens, deps: untouched.

## Tests

- `verseShare.test.ts` +5: share-text format/trim/multi-word book;
  URL builder (absolute, encoded book, #verse-N).

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 68/68 pass
- `pnpm build` — pass; chapter route still `●` (not ƒ)

## Manual verification (preview/local)

- Verse card: Copy → clipboard has "text — Book ch:v" + "Copied" status;
  Share → native sheet (mobile/desktop Chrome) or link copied fallback;
  buttons tabbable, don't open the verse panel.
- Scroll a long chapter (e.g. Psalms 119) → gold bar fills top→bottom;
  opening the verse panel doesn't break it.
- `/favorites` Remove → focus lands on Cancel; failed delete restores
  position.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-3-reading-experience-2.md src/lib/verseShare.ts src/lib/verseShare.test.ts src/components/VerseCard.tsx src/components/ReadingProgress.tsx src/components/ChapterVersesClient.tsx src/app/favorites/page.tsx
git commit -m "feat(reading): copy/share verse buttons + reading progress bar (PLAN 3.1 part 2)" -m "VerseCard gains Copy (clipboard + execCommand fallback) and Share (Web Share API else copy canonical #verse-N link) buttons with inline aria-live confirmation; works for guests. ReadingProgress bar tracks the chapter scroll container (passive listener + ResizeObserver, aria-hidden, reduced-motion safe). Favorites delete confirm now focuses Cancel first and restores original index on rollback (3.3 review fix). verseShare helpers + tests. Chapter route stays ISR."
git push -u origin phase-3/reading-experience-2
```

## PR

**Title:** `feat(reading): copy/share verse buttons + progress bar (PLAN 3.1, part 2)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Completes PLAN 3.1 (deferred part): per-verse Copy and Share buttons with
inline aria-live confirmation, plus a thin reading-progress bar driven by
the chapter scroll container. Includes a small review fix on /favorites:
delete confirm focuses Cancel (not the destructive Remove) and failed
deletes restore the original list index.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 68/68 · pnpm build: pass
- Chapter route still ● ISR; verse text still in server HTML
- 5 new unit tests (verseShare formatters/link builder)
- Manual: copy/share on guest + signed-in, progress bar scroll, confirm focus

## Checklist

- [x] Scope matches PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] VerseCard memoization preserved (stable props/callbacks)
- [x] Server Components by default; `"use client"` minimal
- [x] Docs updated (PLAN.md — Phase 3 marked complete)
- [x] No new dependencies or env vars
- [ ] Reviewer sign-off

## Notes for reviewer

- Share link uses siteUrl() — set NEXT_PUBLIC_SITE_URL in production so
  shared links are canonical (falls back to localhost:3000 otherwise).
- Progress bar is decorative (aria-hidden); scroll-driven so
  prefers-reduced-motion needs no special handling beyond transition off.
```
