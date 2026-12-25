# PR draft: fix/a11y-keyboard-access

Base: `develop` · Branch: `fix/a11y-keyboard-access`
Step 2 of the UI overhaul program (docs/PLAN.md §"UI overhaul program").

## What

Makes core verse interactions keyboard/AT-operable and fixes WCAG 2.2 AA
findings Lighthouse caught on mobile.

- `src/components/VerseCard.tsx` — card click was a `div onClick` (mouse-only).
  Now a stretched `<button>` (`absolute inset-0`, `aria-label`, focus ring)
  covers the card; interactive children moved to `z-10`. Heart toggle is a
  real `<motion.button>` with `aria-pressed`. Mobile AI buttons' aria-labels
  now contain their visible text (`label-content-name-mismatch`); icon
  buttons padded to ≥24px targets (`target-size`).
- `src/components/ChapterVersesClient.tsx` — verse panel is
  `role="dialog"` + `aria-label`; close button labeled; focus moves into the
  panel on open, `Escape` closes, focus returns to the verse's open button.
- `src/components/Navbar.tsx` — mobile menu toggle gets `aria-expanded` /
  `aria-controls`, dynamic label; panel gets `id`; `Escape` closes and
  returns focus; focus moves to first item on open; closed panel is
  `invisible` so off-screen links leave the tab order.
- `src/components/ClientAuthWrapper.tsx` — `MotionConfig reducedMotion="user"`
  honors `prefers-reduced-motion` for all framer-motion components.
- `src/app/layout.tsx` — skip link ("Skip to content") + `#main-content`.
- `src/app/favorites/page.tsx` — verse reference is a real `Link`
  (keyboard path to the chapter); card click kept for pointer users.
- `src/components/NoteCard.tsx`, `ChapterVersesClient.tsx`, `favorites` —
  sub-24px icon/text buttons padded to AA target size.
- `e2e/a11y.spec.ts` — 4 new keyboard tests (panel open/Escape/focus-return,
  heart button semantics, mobile menu expanded/Escape, skip link).

## Verified (actually ran)

- `pnpm lint` — 0 errors (5 pre-existing warnings)
- `pnpm typecheck` — clean
- `pnpm build` — clean; chapter First Load 190kB (unchanged)
- `pnpm test` — 220/220
- `pnpm test:e2e` — **11/11 pass** (7 smoke + 4 new a11y)
- Lighthouse mobile, `/books/Genesis/1` (`docs/perf-baseline/step2b-*`):
  a11y **95 → 100**, BP 100, SEO 100. First run caught the two failures above;
  fixed and re-verified.

## Not verified / unmet

- Signed-in flows (favorites/notes buttons) not exercised — no credentials.
- AI chat drawer drag is pointer-only (panel itself is fully operable);
  flagged for a later pass if desired.
- Text-selection on verse cards is now impossible (stretched button overlay);
  Copy/Share buttons cover the use case.

## Checklist

- [x] lint / typecheck / build / unit / e2e green
- [x] Lighthouse a11y 100 mobile on chapter page
- [x] Keyboard path for every previously mouse-only action found
- [x] No layout/visual regressions (measure-layout unchanged)
- [ ] Human pass with screen reader recommended

## Ship kit

```
git add -- src/components/VerseCard.tsx src/components/ChapterVersesClient.tsx \
  src/components/Navbar.tsx src/components/ClientAuthWrapper.tsx \
  src/components/NoteCard.tsx src/app/layout.tsx src/app/favorites/page.tsx \
  e2e/a11y.spec.ts scripts/measure-layout.mjs docs/perf-baseline \
  docs/pr-drafts/a11y-keyboard-access.md
git commit -m "fix(a11y): keyboard-operable verse cards, nav menu, focus management"
git push -u origin fix/a11y-keyboard-access
```

PR title: `fix(a11y): keyboard-operable verse cards, nav menu, focus management`
Base: `develop`
