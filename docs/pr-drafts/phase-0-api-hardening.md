# Ship kit: phase-0-api-hardening

Branch: phase-0/api-hardening   (base: develop)

## What changed

- New `src/lib/validation.ts` — zod schemas for all POST/PATCH bodies
  (favorites, notes, signup, ai), `parseJsonBody` (malformed JSON → 400, never 500),
  `intParam` (NaN-safe query params), `badRequest`/`tooManyRequests` helpers.
- New `src/lib/rateLimit.ts` — dependency-free per-IP fixed-window limiter (10 req/min).
- `/api/ai` and `/api/signup`: rate limited per IP; consistent `{ error }` shape; 429 + Retry-After.
- favorites POST/PATCH, notes POST/PATCH, signup POST: zod-validated; integer checks
  with NaN guards on chapter/verseNumber/verse; note content capped (Slate node
  array: ≤500 nodes, depth ≤10, serialized ≤50 KB for both string and array
  forms — array form matches the string cap).
- GET favorites/notes: query params parsed via `intParam` — bad values ignored
  instead of producing Prisma 500s.
- `[id]` routes: all 500 responses return generic `{ error: "Internal server error" }`
  (no `error.message` leakage) across GET/DELETE/PATCH in favorites and notes.
- Rate limiter: hard cap of 10,000 buckets (expired-then-oldest eviction) and
  `clientIp` prefers `x-vercel-forwarded-for` with a self-hosting caveat comment.
- `zod` added (approved). PLAN.md: 0.1 marked merged, 0.2 marked implemented.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm build` — pass (Next 15.5.29)

## Manual verification needed (preview)

- Signup: valid signup works; weak password rejected; >10 signups/min → 429
- Favorites: add/remove favorite; PATCH verseText; malformed JSON → 400
- Notes: create note (content is JSON string of Slate nodes); oversized/deeply
  nested content → 400
- AI: ask question works; >10 prompts/min from one IP → 429
- Guests: favorites/notes endpoints still 401 without session

## Notes for reviewer

- Rate limiter is in-memory per instance — resets on cold start, doesn't
  coordinate across instances, and `x-forwarded-for` is client-controllable
  off-Vercel (documented in code); Redis if we scale.
- Note `content` accepts both the client's JSON-string form and raw arrays;
  arrays are normalized to strings to match `NoteCard`'s `JSON.parse`.
- Auth flow untouched; no schema changes.

## Commands

```
git add -- package.json pnpm-lock.yaml docs/PLAN.md src/lib/validation.ts src/lib/rateLimit.ts src/app/api
git commit -m "feat(api): zod validation and rate limiting on all write endpoints" -m "Malformed bodies now return 400 instead of 500; /api/ai and /api/signup are rate-limited per IP (10/min)."
git push -u origin phase-0/api-hardening
```

## PR

**Title:** `feat(api): zod validation + per-IP rate limits (PLAN 0.2)`

**Base:** `develop`

**Description:**

```markdown
## What & why
Implements docs/PLAN.md → 0.2. Hardens all API write endpoints: zod validation,
NaN-safe params, bounded note content, consistent { error } shape, and a
dependency-free per-IP rate limit (10 req/min) on /api/ai and /api/signup.

## How verified
- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm build: pass
- Scope: src/app/api/** + src/lib/{validation,rateLimit}.ts + zod only

## Checklist
- [x] One PLAN item; no drive-by changes
- [x] Inputs validated before Prisma; queries still session-scoped
- [x] Malformed JSON → 400, never 500
- [x] No auth/schema/UI changes
- [ ] Manual: signup, favorites, notes, AI on preview
- [ ] Reviewer sign-off

## Notes for reviewer
- In-memory rate limiter (per instance); swap for Redis if scaling out
- Note content accepts JSON string (current client) or array; arrays normalized to string
```
