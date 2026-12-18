# Ship kit: phase-3-notes-favorites-ux

Branch: phase-3/notes-favorites-ux   (base: develop)

## alert()/confirm() inventory (all replaced — grep now clean)

| File:line | Purpose | Replacement |
|---|---|---|
| `ChapterVersesClient.tsx` ~L246 | favorite toggle failure | inline `role="alert"` banner + rollback |
| `ChapterVersesClient.tsx` ~L304 | empty note validation | inline `role="alert"` banner |
| `ChapterVersesClient.tsx` ~L327 | note save failure | inline `role="alert"` banner |
| `ChapterVersesClient.tsx` ~L336 | `confirm("Delete this note?")` | inline two-step confirm in `NoteCard` |
| `ChapterVersesClient.tsx` ~L344 | note delete failure | inline `role="alert"` banner + rollback |

## What changed

- `src/components/NoteCard.tsx` — two-step inline delete confirm ("Delete
  this note?" + Cancel/Delete). Focus moves to Cancel on open, Escape
  cancels and returns focus to the Delete trigger. `"use client"` added.
- `src/components/ChapterVersesClient.tsx`
  - `actionError` state → dismissible `role="alert"` banner in the sticky
    header for favorite/save/delete failures and empty-note validation.
  - `toggleFavorite` is optimistic: heart updates immediately (temp id →
    real id on success), rolls back with inline error on failure; per-verse
    in-flight guard via `favoritePending` ref blocks double-clicks without
    changing callback identity (VerseCard memoization preserved).
  - `handleDeleteNote` is optimistic (removes from `userNotes` +
    `notesForVerse`, restores on failure) and stays referentially stable
    via latest-value refs.
  - Empty-note check extracted to `isSlateContentEmpty`.
- `src/app/favorites/page.tsx`
  - Guests get a sign-in prompt card (was: silent redirect to /login).
  - Load error gains a Retry button (reload counter).
  - Delete is optimistic with rollback + inline confirm row (Escape
    cancels, focus returns to Remove); focus moves to the list after
    delete; `actionError` banner for failures.
  - Loading `role="status"`, errors `role="alert"`; empty state adds an
    "Open Genesis 1" CTA next to "Explore Books".
- `src/lib/slateUtils.ts` — `isSlateContentEmpty` (whitespace-aware).

## Scope notes

- No dedicated `/notes` page exists — notes surface via `NoteCard` on
  chapter pages (mobile cards + desktop panel); that delete flow is what
  was polished.
- API routes, auth, schema, search, chapter reading, tokens, deps: untouched.
- `VerseCard.tsx` unchanged — confirm lives inside `NoteCard`, so all
  callbacks/props are identical.

## Tests

- `slateUtils.test.ts` +4: empty paragraph, whitespace-only, real text,
  null/undefined.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 63/63 pass
- `pnpm build` — pass; chapter route still `●` ISR (verse text remains in
  server HTML), `/favorites` still `○` static
- `grep alert(|confirm(` in src/ → no matches

## Manual verification (preview/local)

- Chapter page: heart toggles instantly; kill network → heart rolls back +
  inline error; rapid double-click on heart → single request.
- Note delete (mobile card + desktop panel): Delete → inline confirm;
  Escape/Cancel returns focus; confirm removes instantly, failure restores.
- Save empty note → inline "Note is empty" message (no dialog).
- `/favorites` as guest → sign-in prompt (no redirect, no spinner);
  signed-in → Remove → confirm → optimistic removal; error → Retry.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-3-notes-favorites-ux.md src/app/favorites/page.tsx src/components/ChapterVersesClient.tsx src/components/NoteCard.tsx src/lib/slateUtils.ts src/lib/slateUtils.test.ts
git commit -m "feat(notes): inline confirms, optimistic favorites/notes, guest prompts (PLAN 3.3)" -m "Replaces all alert()/confirm() with inline UI: dismissible role=alert banner for action errors; NoteCard gains a two-step delete confirm (Escape cancels, focus returns to trigger). Favorite toggle and note delete are optimistic with rollback and in-flight guards; VerseCard memoization preserved via stable callbacks/refs. Favorites page: guest sign-in prompt instead of redirect, Retry on error, optimistic remove with confirm, 'Open Genesis 1' empty-state CTA."
git push -u origin phase-3/notes-favorites-ux
```

## PR

**Title:** `feat(notes): inline confirms, optimistic favorites/notes, guest prompts (PLAN 3.3)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 3.3. Removes every native `alert()`/`confirm()`
(5 sites, all in ChapterVersesClient) in favor of inline, accessible UI.
Favorite toggles and note deletes are now optimistic with rollback and
in-flight guards. The favorites page gets a guest sign-in prompt (was a
silent redirect), a Retry on load errors, an "Open Genesis 1" empty-state
CTA, and the same optimistic+confirm delete pattern. VerseCard memoization
is preserved (callbacks stay stable via refs).

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 63/63 · pnpm build: pass
- grep alert(|confirm(|window.confirm in src/ → none
- Chapter route still ● ISR; verse text still in server HTML
- 4 new unit tests (isSlateContentEmpty)

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` remain
- [x] Inputs validated; user-data queries still session-scoped
- [x] Server Components by default; `"use client"` minimal
- [x] Docs updated (PLAN.md)
- [x] No new dependencies or env vars
- [ ] Reviewer sign-off

## Notes for reviewer

- No dedicated notes list page exists; notes surface via NoteCard on
  chapter pages — that flow is what got the delete-confirm polish.
- Optimistic favorite add uses a temp id swapped for the server id on
  success; delete rollback re-inserts the original record.
- 3.1 copy/share + progress bar still deferred to reading-experience-2.
```
