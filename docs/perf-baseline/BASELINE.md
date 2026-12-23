# Performance & SEO baseline — 2026-12-23

Measured against `pnpm start` (production build of `fix/ui-layout-polish` @ `7c300bc`),
Lighthouse 12.8.2 via `pnpm dlx`, Chrome headless-shell (Playwright chromium),
localhost. Reports: `*.report.html` / `*.report.json` in this folder.

Reproduce:

```bash
pnpm build && pnpm start
export CHROME_PATH="$LOCALAPPDATA/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe"
pnpm dlx lighthouse@12 <url> --form-factor=<mobile|desktop> \
  --screenEmulation.mobile=<true|false> --output=json --output=html \
  --output-path=docs/perf-baseline/<name>-<formfactor>
```

Note: `pnpm start` serves real upstreams (Bible API, Supabase). Phase-5.3 LHCI
numbers (Perf 0.78–0.99, LCP ≤700ms) were desktop-preset with a mocked upstream —
not comparable to these mobile-throttled localhost runs.

## Scores

| Page | Form factor | Perf | A11y | BP | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|
| / | mobile | 67 | 100 | 100 | 100 | 3.8s | 0 | 950ms |
| / | desktop | 67 | 100 | 100 | 100 | 3.8s | 0 | 260ms |
| /books | mobile | 78 | 100 | 100 | 100 | 3.8s | 0 | 460ms |
| /books | desktop | 62 | 100 | 100 | 100 | 3.8s | 0.057 | 330ms |
| /books/Genesis | mobile | 70 | 100 | 100 | **91** | 4.0s | 0.047 | 670ms |
| /books/Genesis | desktop | **36** | 100 | 100 | **91** | 4.7s | **0.247** | 550ms |
| /books/Genesis/1 | mobile | 68 | 100 | 100 | 100 | 4.1s | 0 | 770ms |
| /books/Genesis/1 | desktop | 48 | 100 | 100 | 100 | 4.4s | 0 | 760ms |

## Findings

### Performance (target: mobile ≥90, LCP <2.5s, CLS <0.1, INP <200ms)

- **LCP ~3.8–4.7s everywhere; 69–84% is Render Delay.** FCP is fast (1.0–1.2s),
  TTFB ~460–510ms. The LCP element waits on render, not network — consistent
  with webfont swap (Montserrat) and/or hydration blocking paint of the hero.
- **TBT 260–950ms.** Script evaluation ~1.25s (mobile throttle): webpack runtime
  + shared chunks ~103KiB First Load; framer-motion + auth/session hydration on
  every route. Home mobile TBT 950ms is the worst.
- **Unused JS ~35KiB** on home (`7996-*.js`, 90% wasted).
- **Render-blocking CSS** ~174–430ms savings (single ~9.6KiB stylesheet).
- **CLS 0.247 on /books/Genesis desktop** — fails the 0.1 budget. Likely the
  chapter-pill grid reflow or late font swap; needs investigation.
- **DOM size 875 elements** on chapter pages — moderate.
- Bundle (from `pnpm build`): `/` 112KiB, `/books` 106KiB, chapter **190KiB**,
  `/search` 155KiB First Load JS; shared 103KiB; middleware 34.1KiB.

### SEO (target: 100)

- **`/books/[bookName]` scores 91 — missing meta description** (both form
  factors). Page has no `generateMetadata`/`metadata` export.
- Canonical URLs: `canonical` audit returned null everywhere — no
  `alternates.canonical` set; relies on default. Verify intent.
- `/search` handled in Phase 5 (`?q=` noindex via middleware).
- `/login`, `/favorites` disallowed in robots.txt (intentional).
- Sitemap covers all ~1,189 chapter URLs; scripture is SSR'd/ISR — good.

### Accessibility / best-practices

- Both already **100** on all 8 runs — but Lighthouse does not detect the
  click-only divs (`VerseCard`, heart toggle) or mobile-menu focus issues
  found in code review; manual fixes still required.
