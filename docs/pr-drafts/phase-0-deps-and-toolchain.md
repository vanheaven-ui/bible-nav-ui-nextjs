# Ship kit: phase-0-deps-and-toolchain

Branch: phase-0/deps-and-toolchain   (base: develop)

## What changed

- `next` 15.4.4 → **15.5.29** (clears critical RCE/SSRF/middleware advisories)
- `react` / `react-dom` 19.1.0 → **19.2.9**; `eslint-config-next` → 15.5.29
- `next-auth` 5.0.0-beta.31 → **5.0.0-beta.32**; `@auth/prisma-adapter` → **2.11.3** (clears critical `@auth/core` advisories)
- Removed unused `axios`, `google-auth-library`; kept `@google/generative-ai` (Phase 4)
- `sharp` resolved to **0.35.6** (all sharp/libvips advisories cleared)
- Scripts: `lint` → `eslint .` (was deprecated `next lint`), added `test` placeholder
- `eslint.config.mjs`: ignore `.next/` etc. so flat-config lint works
- Deleted `package-lock.json`; `pnpm-lock.yaml` regenerated and committed
- `.env.example`: added `AUTH_SECRET` (Auth.js v5 canonical name)
- `docs/PLAN.md`: vitest approved for 0.3

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings in scripts/postcss config)
- `pnpm typecheck` — pass
- `pnpm build` — pass (Next 15.5.29, 14 routes)
- `pnpm audit --prod` — **9 remaining** (see below); `pnpm audit` total 36 (1 critical, dev-only)

## Remaining audit findings (not fixable in this PR)

| Package | Severity | Path | Why not fixed |
|---|---|---|---|
| postcss 8.4.31 | high/mod | `next>postcss` (pinned exactly by Next) | Needs pnpm override or Next 16 — out of scope |
| nanoid, source-map-js | high | `next>postcss>` | Same chain as above |
| deepmerge-ts, effect | high | `prisma>@prisma/config` | Latest prisma 6.x (6.19.3) still vulnerable; fix needs prisma 7+ or override |
| cross-spawn <7.1.1 | **critical (dev-only)** | `eslint>cross-spawn` | eslint 9.39.4 pins it; eslint 10 not supported by eslint-config-next 15 peer range; override needed |
| brace-expansion, js-yaml, minimatch, browserslist, etc. | high/mod | eslint/tailwind toolchain | Transitive devDeps; fix via updates/overrides later |

## Flags for reviewer

- **Auth gate**: next-auth beta.31→beta.32 is a patch bump; no code changes. Build/typecheck pass, but **verify login + Google OAuth on the Vercel preview** before merge.
- `AUTH_SECRET` vs `NEXTAUTH_SECRET`: v5 canonical is `AUTH_SECRET`; both accepted. `.env.example` and `ci.yml` updated.
- `pnpm audit --prod` counts `prisma` because it sits in `dependencies` — moving the CLI to `devDependencies` would drop the `@prisma/config` findings from prod audit. Suggest as a follow-up.
- Next warns about a stray `package-lock.json` in the **parent** directory (`2026-projects/`) — outside this repo; consider `outputFileTracingRoot` in `next.config.ts` or removing that file.

## Commands

```
git add -- package.json pnpm-lock.yaml package-lock.json eslint.config.mjs .env.example docs/PLAN.md
git commit -m "chore(deps): upgrade next/next-auth/react to patched versions, remove unused deps" -m "Clears critical advisories in next 15.4.4 and @auth/core. sharp resolved to 0.35.6. Lint script moved to eslint flat config; package-lock removed in favor of pnpm-lock."
git push -u origin phase-0/deps-and-toolchain
```

## PR

**Title:** `chore(deps): patch next, next-auth, react; single pnpm lockfile`

**Base:** `develop`

**Description:**

```markdown
## What & why
Implements docs/PLAN.md → 0.1. Vercel was blocking deploys on vulnerable
next@15.4.4 (CVE-2025-66478 + later advisories). Upgrades to patched releases,
removes unused deps, fixes the lint script, and commits pnpm-lock.yaml.

## How verified
- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm build: pass (Next 15.5.29)
- pnpm audit --prod: 9 remaining, all transitive (postcss pinned by Next,
  @prisma/config via prisma 6.x) — need overrides or major bumps, listed in PR
- No app logic, UI, or schema changes

## Checklist
- [x] Scope matches PLAN 0.1
- [x] No new dependencies (only removals + version bumps)
- [x] .env.example updated (AUTH_SECRET)
- [ ] Verify login/Google OAuth on preview (auth gate)
- [ ] Reviewer sign-off

## Notes for reviewer
- next-auth 5.0.0-beta.31 → beta.32 (patch); verify auth on preview
- Remaining audit findings documented above; no --force overrides used
```
