# Ship kit: phase-0-guest-chapter-read

Branch: phase-0/guest-chapter-read   (base: develop)

## What changed

`src/app/books/[bookName]/[chapterNumber]/page.tsx` only:

- Removed the `status !== "authenticated"` early return — guests no longer get
  an infinite spinner; the effect waits only for `status === "loading"`.
- Favorites/notes fetch still guarded by `if (session)` — guests make zero
  authenticated API calls (no 401 noise).
- Guest favorite/annotate attempts now show a dismissible inline sign-in
  prompt (`role="alert"`, Link to `/login`, keyboard-focusable, ✕ dismiss)
  **next to the control they used**: favorite prompts render by the heart at
  the top of the verse card; note prompts render by the "+ Add Note" button
  (mobile card / desktop verse panel). Each new attempt retargets the prompt
  to that verse+action.
- Guards added in `toggleFavorite`, `handleSaveNote`, mobile "+ Add Note",
  and desktop "+ Add Note" entry points.
- Signed-in behavior unchanged.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 25/25 pass
- `pnpm build` — pass

## Manual verification needed (preview/local)

- **Guest**: open `/books/John/3` logged out → verses render, no spinner;
  no `/api/favorites` or `/api/notes` requests in Network tab; click heart or
  "+ Add Note" → sign-in prompt appears, dismiss works, Sign in link works.
- **Signed-in**: favorite toggle, add/edit/delete note still work; no prompt.
- Verse deep-link `?verse=N` scroll still works for guests.

## Notes for reviewer

- No automated test added — component behavior needs RTL/jsdom (new devDeps,
  out of scope); manual verification above covers it.
- Existing `alert()`/`confirm()` calls untouched (Phase 3.3 scope).

## Commands

```
git add -- "src/app/books/[bookName]/[chapterNumber]/page.tsx" docs/PLAN.md docs/pr-drafts/phase-0-guest-chapter-read.md
git commit -m "fix(books): let guests read chapters; prompt sign-in for favorites/notes" -m "Removes the authenticated-only early return that trapped logged-out users on a spinner. Guests never call favorites/notes APIs; annotate actions show an inline sign-in prompt."
git push -u origin phase-0/guest-chapter-read
```

## PR

**Title:** `fix(books): guest chapter reading + sign-in prompt (PLAN 0.4)`

**Base:** `develop`

**Description:**

```markdown
## What & why
Implements docs/PLAN.md → 0.4. Guests previously saw an infinite spinner on
chapter pages because data loading waited for authentication. Now anyone can
read; favorites/notes still require sign-in via an inline prompt.

## How verified
- pnpm lint/typecheck/test/build all pass
- Scope: chapter page component only; no API/auth/schema changes

## Checklist
- [x] One PLAN item
- [x] Guests make no authenticated API calls
- [x] Accessible prompt (role=alert, keyboard, dismissible)
- [x] Signed-in behavior unchanged
- [ ] Manual: guest read + prompt, signed-in flows on preview
- [ ] Reviewer sign-off
```
