# Ship kit: phase-1-server-components

Branch: phase-1/server-components   (base: develop)

**Split:** YES — per the ~400-line cap, this PR covers the books segment only
(`books/page.tsx`, `books/[bookName]/page.tsx`,
`books/[bookName]/[chapterNumber]/page.tsx` + boundaries). Homepage
(`src/app/page.tsx`) and `search/page.tsx` conversion goes to follow-up branch
`phase-1/server-components-2`.

## What changed

- `books/page.tsx` → server component. `fetchBibleBooks()` runs server-side
  (12h `revalidate` via existing `fetchJson`); OT/NT split unchanged; route is
  now static (○, Revalidate 12h) per build output.
- `books/[bookName]/page.tsx` → server component. Validates against
  `BOOK_ORDER`/`BOOK_CHAPTERS` → `notFound()` for unknown books; chapter list
  from static `BOOK_CHAPTERS`; verse-per-chapter counts still fetched
  server-side (cosmetic, degrades gracefully if API is down).
- `books/[bookName]/[chapterNumber]/page.tsx` → server component. Validates
  book+chapter → `notFound()` for junk URLs (e.g. `/books/John/999`,
  `/books/NotABook/1`); fetches chapter server-side; verse text is in the SSR
  HTML. Passes `verses`, `scrollToVerse` (?verse=N) to the client island.
- `src/components/ChapterVersesClient.tsx` (new, `"use client"`) — the verse
  grid, verse panel, favorites/notes, note editor, and sign-in prompt moved
  here unchanged. Favorites/notes are fetched client-side only when a session
  exists (0.4 guest behavior preserved); guests make zero auth API calls.
- `loading.tsx` + `error.tsx` (client, `role="alert"`, reset + nav links) at
  `books/`, `books/[bookName]/`, `books/[bookName]/[chapterNumber]/`.
- 1.1 metadata layouts: `robots: noindex,nofollow` added when book/chapter
  params are invalid (closes the junk-URL indexing gap; `notFound()` handles
  the HTTP side).
- `docs/PLAN.md`: 1.1 merged, 1.2 marked implemented-partial with split noted.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 25/25 pass
- `pnpm build` — pass. `/books` → `○` static, Revalidate 12h;
  `/books/[bookName]` and `/books/[bookName]/[chapterNumber]` → `ƒ`
  server-rendered on demand (searchParams makes chapter dynamic; verse text
  still in HTML). No page is client-only anymore in the books segment.

## Manual verification (preview/local)

- `/books` renders book list with JS disabled / view-source.
- `/books/John` lists 21 chapter links; `/books/John/3` view-source contains
  verse text (e.g. "For God so loved") without JS.
- `/books/John/999` and `/books/NotABook/1` → 404.
- Guest: read chapter, click heart / "+ Add Note" → inline sign-in prompt;
  Network tab shows no `/api/favorites` or `/api/notes` calls.
- Signed-in: favorite toggle, notes CRUD, `?verse=N` scroll/highlight,
  desktop verse panel — all unchanged.
- `pnpm dev` → check loading skeletons and error boundary (hard to trigger
  error; skeletons appear on slow networks).

## Notes for reviewer

- Chapter route stays `ƒ` (dynamic) because it reads `searchParams` for
  `?verse=N`; verse HTML is still server-rendered. Making it ISR would require
  dropping the deep-link param — not worth it.
- `userDataError` (favorites/notes fetch failure) now shows as a small inline
  message under the chapter header instead of replacing the verse grid —
  verses are never blocked by user-data failures.
- `alert()`/`confirm()` calls carried over unchanged (Phase 3.3 scope).
- Homepage + search remain client components — follow-up
  `phase-1/server-components-2`.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-1-server-components.md src/app/books src/components/ChapterVersesClient.tsx
git commit -m "feat(books): server-render books/book/chapter pages (PLAN 1.2, part 1)" -m "Books index is static (12h revalidate); book and chapter pages validate params against BOOK_ORDER/BOOK_CHAPTERS and 404 invalid combos. Chapter verse text is server-rendered; favorites/notes/verse panel moved to a client island preserving guest reading and session-gated user data. Adds loading/error boundaries and noindex for invalid params."
git push -u origin phase-1/server-components
```

## PR

**Title:** `feat(books): server-render book and chapter pages (PLAN 1.2, part 1)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 1.2 (part 1 of 2 — homepage + search follow in
phase-1/server-components-2). Converts the books segment to server
components: /books is now static with 12h revalidate, book and chapter pages
fetch server-side, verse text is in the HTML without JS, invalid book/chapter
combos 404 + noindex, and interactive favorites/notes/verse-panel live in a
client island. Guest reading (0.4) preserved.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 25/25 · pnpm build: pass
- Build output: /books → static (Revalidate 12h); chapter route ƒ
  server-rendered, no longer client-only
- Manual: view-source verse text, /books/John/999 → 404, guest sign-in
  prompts, signed-in favorites/notes flows

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id
  (favorites/notes still session-gated client-side)
- [x] Server Components by default; `"use client"` minimal (one island)
- [x] Docs updated (PLAN.md split noted)
- [x] No new dependencies
- [ ] Reviewer sign-off

## Notes for reviewer

- Chapter page reads searchParams (?verse=N) so it stays dynamic (ƒ); verse
  HTML is still SSR'd
- Favorites/notes fetch failure now shows an inline message instead of
  blocking the verse grid
- Homepage and search conversion deferred to phase-1/server-components-2
```
