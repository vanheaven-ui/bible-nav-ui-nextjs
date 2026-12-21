# Ship kit: phase-5/docs-and-release

Branch: `phase-5/docs-and-release` (base: `develop`)

## Changes

- `README.md` — rewritten: confirmed shipped features only, demo GIF, stack,
  quick start (Node 20+/pnpm 10, install, env, `prisma migrate deploy` annotated
  as requiring a real `DATABASE_URL` / skippable for guest-only, dev), env var
  table, scripts, tests/CI, docs links, known limitations. **Includes the
  review fix** (migrate step caveat).
- `docs/ARCHITECTURE.md` — new: folder map, rendering/caching, data sources +
  fallbacks, auth, data model, API route table, AI streaming flow, tests/CI,
  one Mermaid diagram.
- `.env.example` — regrouped/commented; all vars the code + Prisma read;
  platform-provided `VERCEL_PROJECT_PRODUCTION_URL` documented but not set.
- `CHANGELOG.md` — new: 0.1.0 entry summarizing Phases 0–5 by user-visible change.
- `docs/assets/demo.gif` — new: 11.4s, 960px, 3.7MB. Real app as guest:
  home → search "John 3:16" → open chapter → copy verse → next chapter.
  Recorded with Playwright `recordVideo` against `pnpm start` (real
  `.env.local`, no mocks), converted with ffmpeg. Script kept in %TEMP%,
  not committed.
- `docs/PLAN.md` — 5.4 marked "this PR"; `fix/a11y-seo-cleanup` relabeled merged
  (git log shows merge 8947720).

## Git state note (important)

The rewritten README was accidentally committed+pushed to `develop` as
`73e2c16`, then reverted on `develop` as `2ed9c68` (both now on origin —
net effect on develop: README unchanged, plus two noise commits in history).
The reviewed README content (incl. the review fix) is preserved in commit
`73e2c16` and is restored onto this branch via `git checkout 73e2c16 -- README.md`
in the ship commands below. Optional cleanup: squash/rebase those two commits
on develop later if desired.

## Notes / bugs found (not fixed, docs only)

- `.next` ISR/fetch cache can serve stale mocked or old upstream data across
  rebuilds — `rm -rf .next` needed when switching between e2e mock server and
  real-data `pnpm start`. Consider noting in AGENTS.md or having
  `e2e/run-server.mjs` clean more aggressively.
- Leftover e2e `next start` processes can keep port 3000 bound after Playwright
  exits on Windows — check `netstat -ano | grep :3000` if the app serves
  "Mock verse" text.

## Verification

- Docs-only + one binary asset; no source/config/test/schema/dependency changes.
- `pnpm lint` — 0 errors (5 pre-existing warnings) · `pnpm typecheck` — clean ·
  `pnpm test` — 220/220 · `pnpm build` — clean (run on this branch).
- Quick start could not be fully run on a clean clone (needs real Postgres +
  secrets); every command/path in the docs was verified against the repo
  (scripts in package.json, workflows, prisma migrations, env vars via grep).
- GIF verified: 11.4s duration, 960px wide, 3.7MB (<5MB), real verse text
  ("For God so loved…"), no auth/PII on screen.

## Ship kit

Run from the repo root (currently on `develop` with the docs files uncommitted
in the working tree — they carry over to the branch checkout safely):

```bash
# 1. Switch to the feature branch and fast-forward it to develop
git checkout phase-5/docs-and-release
git merge develop

# 2. Restore the reviewed README (new version, incl. review fix) from 73e2c16
git checkout 73e2c16 -- README.md

# 3. Commit everything and push
git add -- README.md .env.example CHANGELOG.md docs/ARCHITECTURE.md docs/PLAN.md docs/assets/demo.gif docs/pr-drafts/phase-5-docs-and-release.md
git commit -m "docs: README rewrite, ARCHITECTURE.md, CHANGELOG, env example, demo GIF (PLAN 5.4)"
git push -u origin phase-5/docs-and-release
```

PR title: `docs: README rewrite, ARCHITECTURE.md, CHANGELOG, env example, demo GIF (PLAN 5.4)`
Base: `develop`
