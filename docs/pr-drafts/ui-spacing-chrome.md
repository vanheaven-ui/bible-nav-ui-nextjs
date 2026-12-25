# PR draft: fix/ui-spacing-chrome

Base: `develop` · Branch: `fix/ui-spacing-chrome`
Step 1 of the UI overhaul program (docs/PLAN.md §"UI overhaul program").

## What

Removes the stacked dead space between the fixed header and page content, and
between content and the footer, without ever letting content slide under the
header or footer.

- `src/app/globals.css` — new chrome tokens: `--header-h` (4rem mobile bar /
  5rem desktop ribbon incl. rotation overshoot), `--header-gap`,
  `--chrome-bottom` (5rem AI-FAB zone).
- `src/app/layout.tsx` — wrapper padding now derives from the tokens
  (`pt-[calc(var(--header-h)+var(--header-gap))] pb-[var(--chrome-bottom)]`)
  instead of magic `pt-20 lg:pt-24 pb-20`.
- `src/components/BackButton.tsx` — was an in-flow `h-11` row (~52–60px) on
  every non-home route; now an absolute chip floating in the header gap
  (`top: calc(var(--header-h) + 0.25rem)`), adding zero layout height. Always
  shows its "Back" label now (was icon-only < sm).
- Page top padding normalized so content always clears the chip:
  `books/page.tsx`, `books/[bookName]/page.tsx`, both `loading.tsx` → `pt-10`;
  `search/page.tsx` → `pt-10 md:pt-10`; `login`/`signup`/`not-found`/3× `error.tsx`
  → `pt-14` (centered layouts, short-screen safety).
- `ChapterVersesClient.tsx` + chapter `loading.tsx` — replaced the brittle
  `h-[calc(100dvh-17.25/17.75/18.75rem)]` triple breakpoint with a single
  var-based calc (`100dvh - header - gap - chrome-bottom - footer`); sticky
  header `p-6` → `px-6 pb-6 pt-10` so the chapter title clears the chip.
- `scripts/measure-layout.mjs` — reusable layout verification script
  (h-overflow, chip/content clearance, chapter single-scroll, footer).

## Why

The empty band was three stacked reserves: wrapper `pt-20/lg:pt-24`, the
BackButton row, and per-page `pt-*`. The chip removes ~52–60px on every
non-home page; chapter pages gain ~60px of verse area (back row gone).

## Verified (actually ran)

- `pnpm lint` — 0 errors (5 pre-existing warnings, unchanged)
- `pnpm typecheck` — clean
- `pnpm build` — clean; bundle sizes identical to baseline (no regression)
- `pnpm test` — 220/220 pass
- `node scripts/measure-layout.mjs` — 56 route×viewport checks (320→1920px +
  844×390 landscape): zero horizontal overflow, content top ≥ chip bottom +8px
  everywhere, chapter page `docScrollable=no` at all sizes, footer reachable.
  Chip↔ribbon measured: 8px gap at 1024/1280, no overlap at 1920.
- Lighthouse mobile spot-check (`docs/perf-baseline/step1-*.json`):
  /books perf 68 (baseline 78 — within run-to-run noise, LCP 4.5s vs 3.8s),
  chapter perf 75 (baseline 68); a11y/BP/SEO 100 both; CLS 0.

## Not verified / unmet

- Perf budget (mobile ≥90) NOT met — that's the program-level goal; LCP is
  render-delay bound (font/hydration), addressed in later steps.
- Signed-in views not re-verified (no credentials); chip position is
  auth-independent.
- `router.back()` fallback behavior unchanged (known minor issue, later step).

## Checklist

- [x] lint / typecheck / build / test green
- [x] No content hidden behind header/footer at 320–1920px + landscape
- [x] Scripture still SSR'd; no data-fetching changes
- [x] No new dependencies
- [ ] Human visual pass on real device

## Ship kit

```
git add -- src/app/globals.css src/app/layout.tsx src/app/page.tsx \
  src/app/search/page.tsx src/app/login/page.tsx src/app/signup/page.tsx \
  src/app/not-found.tsx src/app/books src/components/BackButton.tsx \
  src/components/ChapterVersesClient.tsx scripts/measure-layout.mjs \
  docs/perf-baseline docs/PLAN.md docs/pr-drafts/ui-spacing-chrome.md
git commit -m "fix(ui): collapse header/content dead space via chrome tokens"
git push -u origin fix/ui-spacing-chrome
```

PR title: `fix(ui): collapse header/content dead space via chrome tokens`
Base: `develop`
