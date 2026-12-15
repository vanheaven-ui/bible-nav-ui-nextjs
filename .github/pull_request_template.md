## What & why

<!-- One PLAN item. Link it: e.g. "Implements docs/PLAN.md → 0.1" -->

## How verified

<!-- Commands run + results: pnpm lint / typecheck / test / build. Manual checks. Preview URL for UI changes. -->

## Checklist

- [ ] Scope matches one PLAN item; no drive-by changes
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [ ] No `any`, `console.log`, `alert()`/`confirm()` added
- [ ] Inputs validated; user-data queries scoped by session user id
- [ ] Server Components by default; `"use client"` minimal
- [ ] Docs updated if behavior/setup/env changed
- [ ] No new dependencies (or justified in description)
- [ ] Reviewer sign-off

## Notes for reviewer

<!-- Risks, things to look at first, rollout/migration notes -->
