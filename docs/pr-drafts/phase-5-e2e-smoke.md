# Ship kit: phase-5/e2e-smoke

Branch: `phase-5/e2e-smoke` (base: `develop`)

## What

PLAN 5.2 — Playwright smoke tests (guest-only, no login/DB/Gemini) + CI job.

### Tests (7, `e2e/smoke.spec.ts`, chromium only)

1. Home: hero heading, Verse-of-Day card shows a verse + reference, Quick Search card → `/search`.
2. `/books` OT/NT headings; Genesis → chapter 1 shows mocked verse text; Genesis 50 → next-chapter link → Exodus 1.
3. Search "John 3:16" → "Go to" card href `/books/John/3#verse-16` + mocked result; keyword "love" → mocked SuperSearch results.
4. Search upstream 500 → error + Retry → recovery after route flips to 200.
5. `/login` form fields + `/signup` form render.
6. `/books/John/999` → 404 page ("404" / "Unwritten").
7. Guest chapter read: zero requests to `/api/favorites` or `/api/notes`.

### Mocking

- **Server-side (SSR/ISR) upstreams**: `e2e/mock-upstream.cjs` patches `globalThis.fetch` inside the Next server process, preloaded via `node --require` by `e2e/run-server.mjs` (which wipes `.next`, runs `next build` then `next start`). Canned responses for bible-api.com, api.biblesupersearch.com, beta.ourmanna.com; all other hosts pass through. **Zero production-code changes, no env vars.**
- **Client-side search calls** (browser → upstream, CSP allows): `page.route` mocks in the spec.
- Deterministic env for the e2e server (in `playwright.config.ts` `webServer.env`, overrides `.env.local`): `DATABASE_URL`, `DIRECT_URL` (postgresql://user:pass@localhost:5432/db), `AUTH_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL=http://localhost:3000`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY` — all dummy values.

### Config/scripts/CI

- `playwright.config.ts`: chromium only, baseURL `http://localhost:3000`, `retries: CI?1:0`, trace on-first-retry, reporters list+html, `webServer` = production build+start.
- `vitest.config.mts`: excludes `e2e/**` (Playwright owns `*.spec.ts` there).
- `package.json`: `test:e2e`, `test:e2e:ui`; devDep `@playwright/test@1.65.2` (exact pin).
- `.github/workflows/ci.yml`: new `e2e` job — pnpm install, `playwright install --with-deps chromium`, `pnpm test:e2e`, uploads `playwright-report/` + `test-results/` on failure.

### Testability changes

None — no `data-testid`/aria-label additions needed; existing semantics sufficed.

### Notes

- `/books/[book]/[chapter]` is ISR (`revalidate` + `dynamicParams`): Next.js serves the not-found UI with HTTP **200** for unknown chapters (verified via curl) — the test asserts the 404 page renders, not the status code. Pre-existing behavior, unchanged.
- `reuseExistingServer: false` — a running `pnpm dev` on :3000 must be stopped before `pnpm test:e2e` (the e2e server needs the fetch mock; a dev server would hit real upstreams).

## How verified

- `pnpm test:e2e` ✅ 7/7 — run twice consecutively, stable.
- `pnpm lint` ✅ 0 errors (5 pre-existing warnings) · `pnpm typecheck` ✅ · `pnpm test` ✅ 220/220 · `pnpm build` ✅ (chapter route still `●` SSG).

## Manual verification

- First CI run of the `e2e` job (browser download + build time).
- Optionally `pnpm test:e2e:ui` locally for the Playwright UI mode.

## Checklist

- [x] No app behavior/API/schema/auth/design changes; no new env vars in prod code
- [x] Guest-only tests; no login, DB writes, or Gemini calls
- [x] Flaky external calls fully mocked (server + browser)

```
git add -- docs/PLAN.md docs/pr-drafts/phase-5-e2e-smoke.md package.json pnpm-lock.yaml playwright.config.ts vitest.config.mts .gitignore .github/workflows/ci.yml e2e/
git commit -m "test(e2e): Playwright smoke suite + CI job with mocked Bible upstreams (PLAN 5.2)"
git push -u origin phase-5/e2e-smoke
```

PR title: `test(e2e): Playwright smoke suite + CI job (PLAN 5.2)`
Base: `develop`
