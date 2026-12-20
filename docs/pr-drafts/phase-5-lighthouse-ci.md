# Ship kit: phase-5/lighthouse-ci

Branch: `phase-5/lighthouse-ci` (base: `develop`)

## What

PLAN 5.3 — Lighthouse CI budgets + workflow. `@lhci/cli@0.17.0` exact pin (0.18.0 was <7 days old). No app code changes.

### Baseline (local, desktop preset, median of 3 runs)

| Page | Perf | A11y | BP | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| `/` | 0.78 | 0.95 | 1.00 | 1.00 | 684ms | 0.000 |
| `/books` | 0.99 | 0.95 | 1.00 | 1.00 | 656ms | 0.049 |
| `/books/John/3` | 0.90 | 0.96 | 1.00 | 1.00 | 694ms | 0.049 |
| `/search` | 0.99 | 0.96 | 1.00 | **0.91** | 647ms | 0.049 |
| `/login` | 0.99 | 0.90 | 1.00 | **0.63** | 633ms | 0.049 |

### Budgets (`assertMatrix` in `lighthouserc.js`)

- SEO **error ≥0.95** on indexable pages only — `matchingUrlPattern` lookahead excludes `/login` and `/search` (measured forces this: see findings).
- SEO **warn ≥0.6** on `/login` + `/search` (regressions still surface, don't fail the build).
- A11y **error ≥0.90** (meets measured floor exactly — `/login` = 0.90).
- BP **warn ≥0.90** · Perf **warn ≥0.70** (~5pts under worst baseline 0.78; perf kept warn because run-to-run variance on a shared CI runner is higher than the SEO/A11y audits).
- LCP **warn ≤2500ms**, CLS **warn ≤0.1** (standard "good" thresholds; measured ≤700ms / ≤0.05).

`assertMatrix` used because LHCI forbids combining it with top-level `assertions`; each matrix entry carries its own pattern+assertions.

### App findings (NOT fixed — out of scope)

1. `/search` SEO 0.91 — `meta-description` audit fails (page lacks a meta description).
2. `/login` SEO 0.63 — `is-crawlable` fails: `robots.txt` disallows `/login` (intentional, but Lighthouse counts it against the page's own SEO score).
3. `/login` A11y sits exactly at the 0.90 floor — any small regression will fail the error budget.

### Storage choice

**Filesystem artifacts only** (`upload.target: "filesystem"`) — reports uploaded as a CI artifact on every run; no `temporary-public-storage` (avoids public exposure) and no LHCI GitHub app token required.

### CI

`.github/workflows/lighthouse.yml` on PRs to develop/main: pnpm install → prisma generate → `pnpm build` (same dummy env as ci.yml) → `pnpm lhci` (autorun: collect starts `pnpm start` itself with dummy env via `lighthouserc.js`) → `scripts/lhci-summary.mjs` writes score table to `$GITHUB_STEP_SUMMARY` → `.lighthouseci/` uploaded as artifact (`if: always()`).

Script: `"lhci": "lhci autorun"`. `.lighthouseci/` added to `.gitignore` (vitest/Playwright don't pick it up — no `*.test.*`/spec files inside).

## How verified

- `pnpm lhci` ✅ full autorun locally — collect (15 runs) + assert (all pass) + filesystem upload.
- Budget failure proven: temporarily set a11y `minScore: 0.99` → `lhci assert` exited 1 with per-URL failures → reverted → passes.
- `pnpm lint` ✅ 0 errors (5 pre-existing warnings) · `pnpm typecheck` ✅ · `pnpm test` ✅ 220/220 · `pnpm test:e2e` ✅ 7/7 · `pnpm build` ✅.

## Manual verification

- Open the `lighthouse` job on this PR — confirm scores appear in the job summary and the artifact uploads.
- Mobile preset run deferred (LHCI `settings` is global per collect; desktop-only for now).

## Checklist

- [x] No app behavior/API/schema/auth/design changes; no new app env vars
- [x] No thresholds the current build fails; SEO 0.95 kept for indexable pages
- [x] No real secrets; dummy env reused from e2e/ci jobs

```
git add -- docs/PLAN.md docs/pr-drafts/phase-5-lighthouse-ci.md package.json pnpm-lock.yaml lighthouserc.js .gitignore .github/workflows/lighthouse.yml scripts/lhci-summary.mjs
git commit -m "ci(lighthouse): LHCI budgets + PR workflow with score summary (PLAN 5.3)"
git push -u origin phase-5/lighthouse-ci
```

PR title: `ci(lighthouse): LHCI budgets + PR workflow (PLAN 5.3)`
Base: `develop`
