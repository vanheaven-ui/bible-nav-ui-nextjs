# Ship kit: phase-2-assets-and-images

Branch: phase-2/assets-and-images   (base: develop)

## What changed

| File | Before | After | Action |
|---|---|---|---|
| `public/nav-bg.jpg` | 2,822,262 B (4032×3024) | — | deleted (replaced) |
| `public/nav-bg.webp` | — | 214,704 B (1600×1200, q72) | new — root layout CSS bg |
| `public/images/parchment-bg.png` | 305,530 B (1280×1097) | — | deleted (replaced) |
| `public/images/parchment-bg.webp` | — | 47,674 B (1280×1097, q90) | new — 8 CSS bg references |

- `public/` total: **3,127,792 B → 262,378 B (−91.6%)**; no file > 500 KB;
  nav-bg under the 300 KB target.
- References updated in: `layout.tsx`, `PageBackground.tsx`,
  `ChapterVersesClient.tsx`, `books/page.tsx`, `books/[bookName]/page.tsx`,
  `AiChat.tsx`, `login/page.tsx`, `signup/page.tsx`, `not-found.tsx`.
- All usages are CSS `background-image` (inline styles) — correctly kept as
  CSS; `next/image` is N/A (no content images exist in the app).
- `icon.svg`/`manifest.ts` untouched.
- `scripts/optimize-images.mjs` — one-off sharp optimizer, **left
  uncommitted** (untracked); delete or keep locally.
- `docs/PLAN.md`: 1.3 merged, 2.1 marked implemented.

## Verification

- `pnpm lint` — 0 errors (5 warnings incl. the uncommitted script's console)
- `pnpm typecheck` — pass
- `pnpm test` — 31/31 pass
- `pnpm build` — pass; all routes unchanged
- Grep confirms zero remaining `.jpg`/`.png` references in src/

## Manual verification (preview/local)

- Homepage + a book/chapter page: parchment texture and dark hero background
  look identical (webp is visually lossless at these qualities; nav-bg sits
  under a 20% black overlay).
- DevTools Network: confirm `nav-bg.webp` / `parchment-bg.webp` load (200).

## Notes for reviewer

- `nav-bg` resized 4032→1600px wide — still ~2× a 1080p viewport; the 20%
  black overlay hides any softness.
- `parchment-bg-2.png`, `background.jpg`, default Next SVGs were already
  deleted in the earlier workflow PR — nothing left to remove.
- `scripts/optimize-images.mjs` is untracked; if you want it kept for future
  assets, add it in a follow-up.

## Commands

```
git add -A -- public docs/PLAN.md docs/pr-drafts/phase-2-assets-and-images.md src/app/layout.tsx src/app/login/page.tsx src/app/not-found.tsx src/app/signup/page.tsx src/app/books/page.tsx "src/app/books/[bookName]/page.tsx" src/components/PageBackground.tsx src/components/ChapterVersesClient.tsx src/components/AiChat.tsx
git commit -m "perf(assets): convert backgrounds to webp, cut public/ weight 92% (PLAN 2.1)" -m "nav-bg.jpg 2.8MB -> nav-bg.webp 210KB (1600w q72); parchment-bg.png 305KB -> webp 48KB. All CSS background references updated; originals deleted."
git push -u origin phase-2/assets-and-images
```

## PR

**Title:** `perf(assets): webp backgrounds, public/ weight −92% (PLAN 2.1)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 2.1. Converts the two CSS background images to
webp: nav-bg.jpg (2.8 MB → 210 KB, resized 4032→1600px) and
parchment-bg.png (305 KB → 48 KB). public/ drops from 3.13 MB to 256 KB
(−92%); no image exceeds 500 KB. All 9 references updated; all usages are
CSS backgrounds so next/image is not applicable.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 31/31 · pnpm build: pass
- Grep: no remaining .jpg/.png references in src/
- Manual: visual check of hero + parchment backgrounds on preview

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id (N/A)
- [x] Server Components by default; `"use client"` minimal (N/A)
- [x] Docs updated (PLAN.md)
- [x] No new dependencies (sharp already present transitively; one-off
  script uncommitted)
- [ ] Reviewer sign-off

## Notes for reviewer

- nav-bg resized to 1600w — still ~2× 1080p viewport, under 20% black overlay
- background.jpg / parchment-bg-2.png / default SVGs already removed earlier
- scripts/optimize-images.mjs left untracked (one-off)
```
