# Ship kit: phase-5/unit-tests

Branch: `phase-5/unit-tests` (base: `develop`)

## What

PLAN 5.1 — gap-fill unit tests. **No source changes, no refactors** — every module under test was already exported/pure.

### Gap table (before → after)

| Module | Risk | Existing coverage | Added |
|---|---|---|---|
| `bibleApi` reference-path search | High (Phase 0 regression) | keyword path only | reference routing incl. "1 Corinthians 13:4"/"Song of Solomon 2:1", non-2xx, fallback chain, translation-key fallback |
| `bibleApi` fetchers | Med | none | `fetchBibleVerse`, `fetchBibleBooks`, `fetchBibleChapter` primary+SuperSearch fallback+empty |
| `validation.ts` non-AI schemas | High (400 contract) | AI schemas only | favorites/notes/signup/conversation schemas, `intParam`, Slate bounds (oversize, depth, non-Slate) |
| `rateLimit.ts` | Med | none | window reset, key isolation, sweep, `clientIp` precedence (fake timers) |
| API routes 400-not-500 | High (Phase 0 regression) | ai routes only | favorites/notes/signup POST: invalid bodies → 400, 401 guests, happy paths, signup 429 |
| `conversations` list route | Med | [id] only | GET list: 401/400/pagination/nextCursor |
| `formatDate`, `siteUrl`, `backendApi` | Low | none | relative-time buckets, env precedence, error shape/status/non-JSON/date parsing |
| `slateUtils`, `chapterNav`, `recentSearches`, `verseShare`, `homeFeatures`, `gemini`, `aiContext`, `aiConversations`, `useVerse`, `ai` routes | — | already covered | — |

Phase 0 regressions: multi-word references ✅ (existing + new reference-search tests), OT/NT split ✅ (`isOldTestamentBook` on canonical names — no `Number(id)`), abort-race on verse refresh ✅ (`useVerse.test.ts`), zod 400-not-500 ✅ (new route tests).

## Why

`pnpm test` was green but thin outside the AI work; this locks in the Phase 0 bug-fix regressions and the API validation contract.

## How verified

- `pnpm test` ✅ 220/220, 22 files — all deterministic (mocked fetch/Prisma/session, fake timers, no network/DB)
- `pnpm lint` ✅ 0 errors (4 pre-existing warnings) · `pnpm typecheck` ✅ · `pnpm build` ✅ — chapter route still `●` SSG
- No coverage provider installed (`@vitest/coverage-v8` absent) — gap table used instead; not added per scope.

## Manual verification

None — test-only change.

## Checklist

- [x] Test files + PLAN.md only; zero source diffs
- [x] No new dependencies, env vars, or behavior changes
- [x] All Phase 0 regressions have tests

```
git add -- docs/PLAN.md docs/pr-drafts/phase-5-unit-tests.md src/lib/bibleApi.test.ts src/lib/validation.test.ts src/lib/rateLimit.test.ts src/lib/formatDate.test.ts src/lib/siteUrl.test.ts src/lib/backendApi.test.ts src/app/api/favorites/route.test.ts src/app/api/notes/route.test.ts src/app/api/signup/route.test.ts src/app/api/ai/conversations/route.test.ts
git commit -m "test: gap-fill unit tests — validation schemas, rate limiter, bibleApi fetchers, route 400s (PLAN 5.1)"
git push -u origin phase-5/unit-tests
```

PR title: `test: gap-fill unit tests — validation, rate limit, bibleApi, route guards`
Base: `develop`
