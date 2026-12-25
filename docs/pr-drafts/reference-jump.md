# PR draft: feat/reference-jump

Base: `develop` · Branch: `feat/reference-jump`
Step 5 of the UI overhaul program (docs/PLAN.md §"UI overhaul program").

## What

- `src/components/ReferenceJump.tsx` (new) — compact "Go to reference" field.
  Reuses `parseBibleReference` + `buildChapterVerseHref` from
  `src/lib/bibleApi.ts` (same parser the search page's "Go to" card uses —
  canonical books, aliases like "Psalm"/"Song of Songs", chapter bounds
  checked against `BOOK_CHAPTERS`, optional `:verse` → `#verse-N` hash).
  Invalid input shows an inline `role="alert"` message; input gets
  `aria-invalid`/`aria-describedby`. `role="search"` landmark, sr-only label,
  `useId` for unique ids.
- `src/components/Navbar.tsx` — desktop ribbon gets the compact variant
  (pill input + Go button, `w-32 xl:w-40`); mobile peel menu gets a
  full-width variant that closes the menu on navigate.
- `e2e/smoke.spec.ts` — new "reference jump" describe: desktop nav →
  `/books/John/3`, invalid input → inline error + no navigation, mobile
  menu → navigates + menu closes.

## Why

Direct passage navigation ("John 3:16") was the missing primitive — users had
to browse Books → chapters → verses or use search.

## Verified (actually ran)

- `pnpm lint` — 0 errors (5 pre-existing warnings) · `pnpm typecheck` — clean
- `pnpm build` — clean; chapter First Load still 190kB
- `pnpm test` — 220/220
- `pnpm test:e2e` — **16/16 pass** (3 new reference-jump tests)
  - Note: first e2e run failed with a transient Next.js build error
    ("no direct app page entry found for /_not-found") inside
    `e2e/run-server.mjs`; clean retry passed 16/16.

## Not verified / unmet

- Verse-level jump relies on the existing `#verse-N` scroll behavior on the
  chapter page (same as search deep-links); not re-tested beyond URL/hash.
- No datalist/autocomplete of book names — plain text field; parser covers
  canonical names + aliases only (e.g. "Jn 3:16" abbreviations unsupported,
  consistent with search).
- Desktop ribbon crowding at exactly 1024–1280px not visually checked —
  input is `w-32` there, `xl:w-40` above; measure-layout script can confirm
  no overflow if wanted.

## Checklist

- [x] lint / typecheck / build / unit / e2e green
- [x] Keyboard: input + Go are native form controls; Enter submits
- [x] Error announced via role="alert"; aria-invalid wired
- [x] No new dependencies; parser shared with existing search code
- [ ] Human visual pass — placement inside the desktop ribbon is taste-sensitive

## Ship kit

```
git add -- src/components/ReferenceJump.tsx src/components/Navbar.tsx \
  e2e/smoke.spec.ts docs/pr-drafts/reference-jump.md
git commit -m "feat(nav): reference jump field for book/chapter/verse deep links"
git push -u origin feat/reference-jump
```

PR title: `feat(nav): reference jump field for book/chapter/verse deep links`
Base: `develop`
