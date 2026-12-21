# Ship kit: fix/a11y-seo-cleanup

Branch: `fix/a11y-seo-cleanup` (base: `develop`)

NOTE: this branch currently contains a merge of `phase-5/lighthouse-ci` so the
LHCI tooling exists for verification. **Merge the 5.3 PR first** — after that,
this PR's diff will show only the a11y/SEO changes below.

## Changes

- `src/app/search/page.tsx` — title + meta description rendered in JSX (React
  floats them into `<head>`; the metadata API streams into `<body>` on this
  dynamic route and Lighthouse ignores it). `?q=` noindex moved to middleware.
- `src/middleware.ts` (new) — `X-Robots-Tag: noindex, follow` on `/search?q=`.
- `src/app/login/page.tsx`, `src/app/signup/page.tsx` — password toggle gets
  `aria-label` ("Show password"/"Hide password") + `aria-pressed`, icons
  `aria-hidden`; Google button `text-white` → `text-ink` on `bg-gold`.
- `src/components/Navbar.tsx` — `text-white` → `text-ink` on `bg-camel`
  (desktop Login pill, mobile Login pill, mobile menu tab button).
- `src/components/SearchExplorer.tsx` — "John 3:16"/"love" example links
  `text-crimson` → `text-wine`, hover `text-claret`.
- `src/app/layout.tsx` — `<link rel="preload" as="image"
  fetchPriority="high">` for `/images/parchment-bg.webp`.
- `lighthouserc.js` — `/search` moved back under SEO error ≥0.95 (only
  `/login` remains warn-exempt; robots.txt disallow is intentional).
- `docs/PLAN.md` — post-Phase-5 cleanup entry.

## Lighthouse before → after (desktop, median of 3)

| Page | Category | Before | After |
|---|---|---|---|
| `/search` | SEO | 0.91 | **1.00** |
| `/search` | A11y | 0.96 | 1.00 |
| `/login` | A11y | 0.90 | **1.00** |
| `/login` | SEO | 0.63 | 0.63 (unchanged — `is-crawlable` fails because robots.txt intentionally disallows `/login`; exempted via `assertMatrix` warn ≥0.6) |

`/search` is now asserted at `categories:seo error ≥0.95` and passes — this fix
is what makes it pass. `/login` SEO stays warn-level only.

## Verification

- `pnpm lint` — 0 errors (5 pre-existing warnings)
- `pnpm typecheck` — clean
- `pnpm test` — 220/220
- `pnpm test:e2e` — 7/7
- `pnpm build` — clean (Middleware 34.1 kB)
- `pnpm lhci` — all assertions pass; `lhci assert` re-verified after config change
- Manual: `curl -sI '/search?q=x'` → `x-robots-tag: noindex, follow`;
  `/search` HTML has `<title>`/`<meta name="description">` inside `<head>`

## Ship kit

```
git add -- docs/PLAN.md lighthouserc.js src/app/layout.tsx src/app/login/page.tsx src/app/search/page.tsx src/app/signup/page.tsx src/components/Navbar.tsx src/components/SearchExplorer.tsx src/middleware.ts docs/pr-drafts/fix-a11y-seo-cleanup.md
git commit -m "fix(a11y): Lighthouse findings — /search metadata, password-toggle names, contrast (post-Phase-5)"
git push -u origin fix/a11y-seo-cleanup
```

PR title: `fix(a11y): Lighthouse findings — /search metadata, password-toggle names, contrast`
Base: `develop`
