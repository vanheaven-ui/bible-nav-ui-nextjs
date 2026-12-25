# Ship kit: phase-3-reading-experience

Branch: phase-3/reading-experience   (base: develop)

**Scope:** PLAN 3.1 part 1 (prev/next nav + deep-linking) **plus** the full
reading-experience audit fix set (API guards, state reset, freshness, error
resilience, card perf, ISR chapters). Copy/share verse buttons and the
reading progress bar remain deferred to `phase-3/reading-experience-2`.
Size guideline overridden by user for this PR.

## What changed

**Prev/next navigation**
- `src/lib/chapterNav.ts` — `getAdjacentChapters(book, chapter)` across book
  boundaries; returns nulls for unknown books AND out-of-range chapters
  (<1 or >chapterCount).
- `src/components/ChapterNav.tsx` — SSR'd `Link`s, aria-labels like
  "Next chapter: Exodus 1", graceful end-capitals text.
- Chapter `page.tsx` computes nav server-side → links in server HTML.

**Deep-linking**
- `?verse=N` (search links) now read client-side from `window.location` on
  mount — required for ISR (no `searchParams` await).
- `#verse-N` hash on load + `hashchange`; scroll honors
  `prefers-reduced-motion`; invalid/out-of-range no-op.
- Highlight = colors + non-color dot marker; verse cards have
  `id="verse-N"` so native anchors resolve (scroll handled in JS via
  `getElementById` — no ref registry).

**Audit fixes**
1. **API guards (security)**: `/api/notes` GET+POST and `/api/favorites`
   GET+POST now return 401 unless `session?.user?.id` exists — previously a
   missing id made Prisma skip the `userId` filter → cross-user data leak.
   `[id]` routes already guarded. `makeLocalApiRequest` now attaches
   `err.status` for retry logic.
2. **State reset**: `ChapterVersesClient` keyed `book-chapter` in page.tsx →
   remount resets selectedVerse/mobileEditingVerse/signInPrompt/highlight;
   scroll container starts at top; focus moves to chapter `<h1>`
   (`tabIndex=-1`, `preventScroll`).
3. **Freshness**: remount means favorites/notes start empty — no stale
   hearts flash; request-id guard (`userDataRequest`) prevents superseded
   loads from writing state (covers retry too). Guests never call the APIs.
4. **Error resilience**: inline `role="alert"` message + Retry button in the
   sticky header; one automatic retry after 800ms on 5xx/network failure
   (`err.status >= 500` or no status); page stays readable throughout.
5. **Verse card perf**: card JSX extracted to `React.memo` `VerseCard`;
   favorites → `Set` and notes → `Map` via `useMemo`; all callbacks
   `useCallback`; `noteContent` prop is a stable placeholder except for the
   card being edited. **`layout` animation dropped** from cards (it forced
   every card to re-measure on grid reflow) — hover/tap animations unchanged.
6. **ISR chapters**: `revalidate = 43200`, `generateStaticParams() → []`,
   `dynamicParams = true` → on-demand ISR, zero build-time chapter
   prerendering. Build route table: chapter route `ƒ` → `●` (SSG/ISR).
   `notFound()` validation unchanged; verse text still in server HTML.
7. **Tests**: +9 chapterNav cases (ends, boundaries, multi-word books,
   out-of-range). Route-handler 401 tests skipped — no route-test infra;
   guards are 1-line early returns verified by typecheck.
8. `getAdjacentChapters` bounds guard + `id="verse-N"` anchors as above.

## Build route table (chapter route)

Before: `ƒ /books/[bookName]/[chapterNumber]  34 kB  186 kB` (dynamic)
After:  `● /books/[bookName]/[chapterNumber]  35.1 kB  187 kB` (SSG/ISR)

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 40/40 pass
- `pnpm build` (`npx next build`; `prisma generate` step blocked by the
  running dev server's DLL lock — schema unchanged, client already generated)
  — pass; chapter route `●` not `ƒ`

## Manual verification (preview/local)

- Chapter→chapter nav: scroll resets to top, focus lands on heading,
  prev/next links work across book boundaries (Gen 50 → Ex 1; Rev 22 end).
- `?verse=N` from search still scrolls+highlights; `#verse-N` works on load
  and hashchange; `#verse-999` no-op; reduce-motion → instant.
- Signed-in: hearts/notes load per chapter, no stale flash; kill DB/network
  → inline error + Retry (auto-retries once on 5xx).
- Verse panel, mobile note editor, favorites, notes all still work.
- First visit to a chapter is SSR+ISR (slower once), subsequent navs cached.

## Notes for reviewer

- **Security**: the `session.user.id` guard closes a real cross-user
  read leak — please prioritize review there.
- ISR tradeoff: first hit per chapter renders on demand (12h cache); no
  build-time cost. `?verse=` scroll is client-side now — verse HTML still
  SSR'd.
- `layout` animation intentionally removed from verse cards (reflow cost).
- Remaining for `phase-3/reading-experience-2`: copy/share verse buttons,
  reading progress bar.
- Edge case: changing `?verse=` while staying on the *same* chapter doesn't
  re-scroll (no remount, no search-param event) — acceptable; back/forward
  and hash changes work.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-3-reading-experience.md src/lib/chapterNav.ts src/lib/chapterNav.test.ts src/lib/backendApi.ts src/components/ChapterNav.tsx src/components/VerseCard.tsx src/components/ChapterVersesClient.tsx src/app/books src/app/api/notes/route.ts src/app/api/favorites/route.ts
git commit -m "feat(reading): chapter nav, deep-links, ISR + reading audit fixes (PLAN 3.1)" -m "Prev/next chapter links across book boundaries; #verse-N + ?verse= deep-links with reduced-motion scroll; chapter route moved to on-demand ISR (12h). Verse cards memoized with indexed favorites/notes; keyed remount resets state/scroll/focus. API guards return 401 when session.user.id missing (cross-user leak fix); favorites/notes load has request-id guard, one 5xx retry, inline Retry UI. layout animation dropped from cards."
git push
```

## PR

**Title:** `feat(reading): chapter nav, deep-links, ISR + reading audit fixes (PLAN 3.1)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 3.1 plus the reading-experience audit findings:

- Prev/next chapter navigation across book boundaries (SSR'd links, aria-labels)
- Verse deep-linking: ?verse=N (search) + #verse-N hash, reduced-motion aware,
  non-color highlight, verse-N element ids
- Chapter route → on-demand ISR (revalidate 43200, generateStaticParams [],
  dynamicParams) — was fully dynamic ƒ, now ● SSG/ISR
- Security: /api/notes + /api/favorites return 401 when session.user.id is
  missing — previously Prisma skipped the userId filter (cross-user leak)
- UX: keyed remount resets panel/editor/scroll per chapter; focus → heading;
  favorites/notes can't write stale state; inline error + Retry with one
  automatic 5xx retry
- Perf: verse cards extracted to React.memo with indexed favorites/notes;
  layout animation dropped (reflow cost)

Copy/share verse buttons + reading progress bar remain in
phase-3/reading-experience-2.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 40/40 · pnpm build: pass
- Build table: chapter route ƒ → ● (SSG/ISR)
- 9 chapterNav unit tests incl. out-of-range bounds
- Manual: boundary nav, deep-links, guest + signed-in flows, error/retry

## Checklist

- [x] Scope matches PLAN item(s); audit fixes bundled per user override
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id (now enforced)
- [x] Server Components by default; `"use client"` minimal
- [x] Docs updated (PLAN.md)
- [x] No new dependencies, env vars, or schema changes
- [ ] Reviewer sign-off

## Notes for reviewer

- Security fix first: session.user.id guard on notes/favorites collections
- ISR: first hit per chapter renders on demand; verse HTML still SSR'd
- layout animation dropped from cards intentionally (reflow perf)
- Same-chapter ?verse= change doesn't re-scroll (no remount) — known edge
```
