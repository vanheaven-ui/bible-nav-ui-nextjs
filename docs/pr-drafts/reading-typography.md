# PR draft: feat/reading-typography

Base: `develop` · Branch: `feat/reading-typography`
Step 3 of the UI overhaul program (docs/PLAN.md §"UI overhaul program").

## What

Scripture-first typography + a reading mode for the chapter page.

- `src/app/layout.tsx` — added **Source Serif 4** via `next/font/google`
  (built-in loader, self-hosted, no new dependency) as `--font-source-serif`.
  Montserrat remains the UI face.
- `tailwind.config.ts` — `font-serif` now maps to the Source Serif stack.
  Existing `font-serif` usages (VerseOfDayCard quote, SearchExplorer result
  cards) pick up the real serif automatically.
- `VerseCard.tsx` / verse panel — verse text is now `font-serif text-lg
  leading-8 text-ink` (was sans, inherited taupe). Chapter `h1` is serif.
- `ChapterVersesClient.tsx` — **Reading mode** toggle in the sticky chapter
  header (`aria-pressed`, label flips "Reading mode"/"Card view"):
  - Off (default): existing responsive verse-card grid.
  - On: single centered prose column (`max-w-2xl`), verse number as crimson
    marginalia, serif text, inline favorite/note markers; each row is a
    button opening the verse panel with an informative aria-label.
  - Persisted to `localStorage` (`bible-nav-reading-mode`), loaded post-mount
    to avoid hydration mismatch.
- `e2e/a11y.spec.ts` — new test: toggle swaps grid↔prose column both ways.

## Why

Direction B ("Modern Lectionary"): serif for scripture, sans for chrome,
whitespace over cards when the goal is reading.

## Verified (actually ran)

- `pnpm lint` — 0 errors · `pnpm typecheck` — clean
- `pnpm build` — clean; chapter First Load 190kB (+0.3kB), shared 103kB
- `pnpm test` — 220/220
- `pnpm test:e2e` — **12/12 pass** (incl. new reading-mode test)
- Lighthouse mobile `/books/Genesis/1` (`docs/perf-baseline/step3-*`):
  a11y/BP/SEO 100, CLS 0; perf 61 — within the observed run-to-run noise on
  localhost (baseline 68, prior runs 48–78); LCP 4.7s render-delay bound as
  before. No measurable regression attributable to the font.

## Not verified / unmet

- Reading-mode rows on mobile open the same (desktop-only) verse panel as
  card taps do today — consistent with existing behavior; a mobile notes
  surface is a separate concern.
- Perf budget still unmet program-wide (LCP ~4s); font swap didn't fix it —
  render delay is hydration/script-eval bound, tracked in PLAN.md.
- Signed-in "Summarize my notes" button unchanged.

## Checklist

- [x] lint / typecheck / build / unit / e2e green
- [x] Scripture still SSR'd (verse text in HTML; reading mode is client-side
      rendering of the same data)
- [x] No new dependencies (next/font is built-in)
- [x] Reduced-motion respected (MotionConfig from step 2)
- [ ] Human visual pass — serif/size choices are taste-sensitive

## Ship kit

```
git add -- src/app/layout.tsx tailwind.config.ts src/components/VerseCard.tsx \
  src/components/ChapterVersesClient.tsx e2e/a11y.spec.ts docs/perf-baseline \
  docs/pr-drafts/reading-typography.md
git commit -m "feat(reading): serif scripture face + chapter reading mode"
git push -u origin feat/reading-typography
```

PR title: `feat(reading): serif scripture face + chapter reading mode`
Base: `develop`
