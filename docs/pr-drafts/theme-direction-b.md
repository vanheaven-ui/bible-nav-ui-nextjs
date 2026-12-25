# PR draft: feat/theme-direction-b

Base: `develop` · Branch: `feat/theme-direction-b`
Step 6 of the UI overhaul program (docs/PLAN.md §"UI overhaul program").

## What

Direction B ("Modern Lectionary") token consolidation — value-level retune,
no class renames, so every existing `bg-olive`/`text-parchment` utility picks
up the new palette automatically.

- `src/lib/themeColors.ts` — retuned core tokens:
  - `olive` `#6b705c` → `#2f5d3f` — deep green, now the single interactive
    accent (was already the de-facto accent for borders, chips, focus rings,
    links).
  - `ink` `#2d2a26` → `#1c1917` — slate ink.
  - `parchment` `#f9f5e7` → `#faf8f4` — warm paper.
  - `taupe` `#495057` → `#57534e` — warmer slate for secondary text.
  - `crimson` kept (oxblood scripture marginalia + error/alert accent);
    `gold` kept (Google sign-in brand color + decorative hairlines);
    extended warm neutrals (blush/wheat/camel/sand/…) unchanged — their
    usage is reduced in the Step 7 de-clutter pass.
- `src/app/globals.css` — body was `bg-gray-50 text-gray-900` (cool gray,
  off-palette) → `bg-parchment text-ink`; scrollbar retuned gold→deep-green.
- `src/components/Navbar.tsx` — scrolled ribbon state `bg-gray-50/80` →
  `bg-parchment/80` (2 spots) so the collapsed header matches the paper.

## Why

Direction B spec: warm paper, slate ink, one deep-green accent, serif
scripture (Step 3), restrained chrome. This PR aligns the token layer; the
visible de-cluttering (gradients, blobs, emoji, rotations) is Step 7.

## Verified (actually ran)

- `pnpm lint` — 0 errors (5 pre-existing warnings) · `pnpm typecheck` — clean
- `pnpm build` — clean; bundle sizes unchanged (CSS-only change)
- `pnpm test` — 220/220
- `pnpm test:e2e` — **16/16 pass**

## Not verified / unmet

- **No Lighthouse re-run** — color-only changes; contrast was checked by
  inspection (#2f5d3f on #faf8f4 ≈ 7:1 for text-olive usages, all of which
  are labels/buttons/icons). Recommend a human visual pass — the whole app
  shifts greener/darker.
- Warm secondary tones (cocoa/maroon/blush/wheat gradients) still present —
  intentionally deferred to Step 7 de-clutter.
- **No dark mode** — direction B is light-first; dark theme remains a
  possible later token swap, out of scope here.
- Stray `text-gray-900`/`bg-white/80` card surfaces on login/signup remain —
  readable and on-neutral; revisit in de-clutter if desired.

## Checklist

- [x] lint / typecheck / build / unit / e2e green
- [x] Contrast: accent-on-paper ≈ 7:1; no text sizes reduced
- [x] No new dependencies; token names unchanged → zero call-site churn
- [ ] Human visual pass — global hue shift is taste-sensitive

## Ship kit

```
git add -- src/lib/themeColors.ts src/app/globals.css src/components/Navbar.tsx \
  docs/pr-drafts/theme-direction-b.md
git commit -m "feat(theme): direction-B tokens — paper, slate ink, deep-green accent"
git push -u origin feat/theme-direction-b
```

PR title: `feat(theme): direction-B tokens — paper, slate ink, deep-green accent`
Base: `develop`
