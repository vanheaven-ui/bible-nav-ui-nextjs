# PR draft: feat/header-footer-behavior

Base: `develop` · Branch: `feat/header-footer-behavior`
Step 4 of the UI overhaul program (docs/PLAN.md §"UI overhaul program").

## What

- `src/components/Navbar.tsx` — header now **auto-hides on scroll down** and
  reveals on scroll up or near the top:
  - Hides after >4px downward delta once past 120px; any upward scroll or
    scrollY < 80px restores it.
  - Never hides while the mobile menu is open (menu forces header visible).
  - Hidden state uses `-translate-y-full` + `invisible` — `invisible` removes
    nav links from tab order and the a11y tree while the 500ms
    `transition-all` slide plays out (`motion-reduce:transition-none` added).
  - Removed the desktop ribbon's ±0.5° scroll rotation ("kinetic" effect) —
    the calm-down pass; scrolled collapse (margin/shadow) remains.
- `src/components/Footer.tsx` — quiet restyle: parchment surface with
  hairline `border-olive/15`, serif "Bible Nav" wordmark (links home),
  smaller `text-xs/sm` taupe text, hover = ink + underline (no low-contrast
  camel). Height stays `h-16` so `--chrome-bottom` math is unchanged.
- `e2e/a11y.spec.ts` — new test: header hides on scroll down, returns on
  scroll up and at top.

## Why

Direction B: chrome recedes while reading; footer joins the parchment system
instead of a disconnected white bar.

## Verified (actually ran)

- `pnpm lint` — 0 errors (5 pre-existing warnings) · `pnpm typecheck` — clean
- `pnpm build` — clean; chapter First Load still 190kB, shared 103kB
- `pnpm test` — 220/220
- `pnpm test:e2e` — **13/13 pass** (incl. new header hide/show test)

## Not verified / unmet

- Chapter page scrolls an inner container, so the window-scroll listener does
  not hide the header there — intentional for now (verse-panel scrolls would
  otherwise fight it). Revisit if desired.
- No Lighthouse re-run this step (pure chrome behavior; CLS/perf unaffected
  by transform-only changes — `invisible` toggle doesn't affect layout).

## Checklist

- [x] lint / typecheck / build / unit / e2e green
- [x] Keyboard: hidden header links unreachable (invisible), menu unaffected
- [x] Reduced motion: `motion-reduce:transition-none` on header
- [x] No horizontal-scroll risk (transform only, header already `w-full`)
- [ ] Human visual pass — hide threshold (120px) is taste-sensitive

## Ship kit

```
git add -- src/components/Navbar.tsx src/components/Footer.tsx e2e/a11y.spec.ts \
  docs/pr-drafts/header-footer-behavior.md
git commit -m "feat(nav): auto-hide header on scroll, quiet parchment footer"
git push -u origin feat/header-footer-behavior
```

PR title: `feat(nav): auto-hide header on scroll, quiet parchment footer`
Base: `develop`
