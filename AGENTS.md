# AGENTS.md

Bible Nav: Next.js (App Router) Bible reading and study app. Guests read and search; signed-in users get favorites, notes, and an AI study assistant. Stack: TypeScript, Tailwind CSS, Auth.js (next-auth v5), Prisma + Postgres (Supabase), Gemini, Vercel.

## Commands

- `pnpm dev` — dev server
- `pnpm lint` — ESLint
- `pnpm typecheck` — `tsc --noEmit`
- `pnpm build` — production build
- `pnpm test` — unit tests (added in Phase 5; skip until the script exists)

Run `pnpm lint && pnpm typecheck && pnpm build` before declaring a task done (add `pnpm test` once it exists).

## Git rules — the human owns git

- **Base branch is `develop`.** `main` is production; `develop` is integration.
- **Never** run `git add`, `git commit`, `git push`, `git merge`, `git switch/checkout -b`, `git rebase`, `git reset`, `git stash`, or `gh pr create`. Read-only git (`status`, `diff`, `log`, `branch`) is fine.
- Stay on the current branch. Do not create or switch branches.
- One concern per PR, under ~400 changed lines. If a task is bigger, split it and say so.
- **No new dependencies** without asking first (name the package and why).
- Before coding, show a **5-line plan**: files to touch, approach, risks, how it will be verified.

## End of every task: Ship kit

Print a Ship kit and save it to `docs/pr-drafts/<pr-id>.md`:

```
## Ship kit: <pr-id>
Branch: <type>/<short-name>   (base: develop)

git add -- <explicit paths>
git commit -m "<type>(<scope>): <subject>"
git push -u origin <branch>
```

Plus: PR title (`<type>(<scope>): <summary>`), PR description (what/why, how verified, checklist), and base branch `develop`.

## Code rules

- TypeScript strict; no `any`; no `@ts-ignore` without a comment explaining why.
- Validate all external input (request bodies, query params, route params) before touching the database. Never pass a raw body to Prisma.
- Scope every user-data query by `session.user.id`. Record ids are cuid **strings**.
- Server Components by default; `"use client"` only for interactivity and kept small.
- Fetch Bible data on the server with `fetch` + `revalidate` where possible; never call third-party APIs from the browser.
- No `console.log` in committed code; no `alert()`/`confirm()` in UI code.
- Accessible by default: semantic HTML, labels, keyboard support, visible focus, AA contrast.
- Comment the "why", not the "what".
- Never commit or print secrets; update `.env.example` when adding a variable.

## Docs

- `docs/AUDIT.md` — verified findings (source of truth for what is broken).
- `docs/PLAN.md` — phased improvement plan; each phase lists PR-sized items.
- `docs/workflow.md` — how agent work flows from plan → PR → review.
- `docs/prompts/` — reusable prompts for implementation and review agents.
- `docs/pr-drafts/` — Ship kits, one file per PR.
