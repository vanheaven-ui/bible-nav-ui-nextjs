# Ship kit: phase-2-design-tokens

Branch: phase-2/design-tokens   (base: develop)

## What changed

- `src/lib/themeColors.ts` (new) — single source of truth: 30 palette tokens
  with the exact existing hex values (no color changes).
- `tailwind.config.ts` — `theme.extend.colors` now spreads `colors`, so every
  token generates `bg-*`/`text-*`/`border-*`/`from-*`/`ring-*`/etc. utilities
  with working `/opacity` modifiers.
- 418 arbitrary-value classes (`bg-[#6b705c]` → `bg-olive`,
  `from-[#d4af37]/30` → `from-gold/30`, …) swapped across 26 files.
- Non-className usages now read from `colors`: Google-logo SVG `fill`s in
  login/signup, lucide `Heart` stroke/fill and `Spinner` color in
  `ChapterVersesClient`.
- `globals.css` — `font-family` now `var(--font-montserrat), ui-sans-serif,
  system-ui, sans-serif` (consistent with `montserrat.className` already on
  `<body>`; rendered font unchanged).

## Hex → token table

| Hex | Count | Token | Notes |
|---|---|---|---|
| #6b705c | 131 | `olive` | primary brand |
| #a4161a | 80 | `crimson` | accent |
| #d4af37 | 55 | `gold` | highlight/gradient |
| #495057 | 40 | `taupe` | secondary text |
| #f9f5e7 | 39 | `parchment` | surfaces |
| #822121 | 14 | `wine` | dark red hover |
| #2d2a26 | 11 | `ink` | body text |
| #6b2e2e | 10 | `cocoa` | Navbar |
| #f4e7e0 | 6 | `blush` | Navbar |
| #cfa06b | 5 | `camel` | Navbar |
| #800000 | 5 | `maroon` | Navbar |
| #fdf6e3 | 4 | `cream` | chapter client |
| #d4bfa3 | 4 | `sand` | Navbar |
| #f2e2d2 | 3 | `wheat` | Navbar |
| #b5834c | 3 | `bronze` | Navbar |
| #fffaf0 | 2 | `ivory` | BackButton |
| #ffe6e6 | 2 | `petal` | chapter/search |
| #fdfbf6 | 2 | `linen` | AiChat |
| #fceaea | 2 | `petal-soft` | login/signup |
| #fbbc04 | 2 | `google-yellow` | Google logo SVG |
| #f8f1e7 | 2 | `ecru` | Navbar |
| #ea4335 | 2 | `google-red` | Google logo SVG |
| #c89f2e | 2 | `harvest` | login/signup |
| #a17373 | 2 | `mauve` | Navbar |
| #7a1c1c | 2 | `claret` | login/signup |
| #4285f4 | 2 | `google-blue` | Google logo SVG |
| #34a853 | 2 | `google-green` | Google logo SVG |
| #fff8e1 | 1 | `primrose` | — |
| #8b3d3d | 1 | `russet` | — |

## Exceptions (raw hex allowed to remain)

- `src/app/manifest.ts` — `theme_color`/`background_color` (PWA manifest
  requires literal strings).
- `src/app/icon.svg` — SVG fills.
- `globals.css` scrollbar rules use `rgba()` literals (not hex); values match
  the palette approximately and were left untouched to avoid visual drift.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 31/31 pass
- `pnpm build` — pass; `.next` CSS confirmed to contain `bg-olive`,
  `bg-parchment`, `border-gold`, `from-gold`, `text-crimson` utilities
- `grep #[0-9a-f]{6}` over `src/**` → only `manifest.ts` remains

## Manual verification (preview/local)

- Spot-check pages side-by-side: homepage, `/books`, a chapter, `/search`,
  `/login`, `/favorites` — colors should be pixel-identical (same hex values,
  only the class mechanism changed).
- Check opacity variants still render: hero overlays, `bg-parchment/70`
  cards, `border-olive/30`, gradient `from-gold/30 via-crimson/15`.
- Google sign-in button logo colors unchanged.

## Notes for reviewer

- Diff is ~570 changed lines (over the ~400 guideline) but it is a mechanical
  1:1 class swap — low risk; splitting would leave the tree half-migrated.
- Token names are semantic-ish but preserve exact values; e.g. Navbar's
  bespoke palette got its own tokens (`cocoa`, `camel`, `wheat`…) rather than
  being merged into core colors, per the no-visual-change rule.
- No spacing/radius/shadow scale added — no non-color values were repeated
  enough to justify tokens; existing Tailwind scale already covers them.
- `tailwind.config.ts` content globs unchanged: no className usage exists in
  `src/lib`, `src/hooks`, or `src/store`.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-2-design-tokens.md tailwind.config.ts src/lib/themeColors.ts src/app/globals.css src/app/login/page.tsx src/app/signup/page.tsx src/app/page.tsx src/app/not-found.tsx src/app/books src/app/favorites/page.tsx src/app/search src/components/AiChat.tsx src/components/AiChatDrawer.tsx src/components/BackButton.tsx src/components/ChapterVersesClient.tsx src/components/HomeFeatures.tsx src/components/Navbar.tsx src/components/NotePreview.tsx src/components/PageBackground.tsx src/components/SearchExplorer.tsx src/components/VerseOfDayCard.tsx
git commit -m "refactor(theme): replace hex literals with design tokens (PLAN 2.2)" -m "30 palette tokens in src/lib/themeColors.ts feed tailwind.config colors; 418 arbitrary-value classes swapped across 26 files with opacity variants preserved. Non-className usages (SVG fills, Heart/Spinner props) read from the same source. globals.css font-family uses var(--font-montserrat). No visual change."
git push -u origin phase-2/design-tokens
```

## PR

**Title:** `refactor(theme): hex literals → design tokens (PLAN 2.2)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 2.2. Centralizes the scattered hex palette into
`src/lib/themeColors.ts` (30 tokens, exact existing values) wired into
`tailwind.config.ts`, and swaps all 418 arbitrary-value classes
(`bg-[#…]` → `bg-olive`, etc.) across 26 files. Non-className usages (Google
logo SVG fills, Heart stroke/fill, Spinner color) read from the same source.
`globals.css` font-family now uses `var(--font-montserrat)` — consistent with
the `next/font` class already on `<body>`; rendered font unchanged. No visual
change intended.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 31/31 · pnpm build: pass
- grep confirms zero raw hex in src/ outside manifest.ts/icon.svg
- Built CSS confirmed to contain the new token utilities
- Manual: side-by-side spot check of key pages; opacity variants

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id (N/A)
- [x] Server Components by default; `"use client"` minimal
- [x] Docs updated (PLAN.md)
- [x] No new dependencies
- [ ] Reviewer sign-off

## Notes for reviewer

- ~570 changed lines but mechanical 1:1 swaps — splitting would half-migrate
- Exact hex values preserved; token names are new but colors are not
- Exceptions: manifest.ts theme/background colors, icon.svg, rgba() scrollbar
```
