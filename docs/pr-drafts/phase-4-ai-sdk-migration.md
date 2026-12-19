## Ship kit: phase-4-ai-sdk-migration
Branch: phase-4/ai-sdk-migration   (base: develop)

```
git add -- docs/PLAN.md package.json pnpm-lock.yaml src/app/api/ai/route.ts src/components/AiChat.tsx src/components/AiChatDrawer.tsx src/lib/aiChat.test.ts src/lib/aiStream.ts src/lib/backendApi.ts src/lib/gemini.test.ts src/lib/gemini.ts src/lib/validation.ts docs/pr-drafts/phase-4-ai-sdk-migration.md
git commit -m "feat(ai): migrate /api/ai to @google/genai with streaming + chat history (PLAN 4.1)"
git push -u origin phase-4/ai-sdk-migration
```

**PR title:** `feat(ai): migrate /api/ai to @google/genai with streaming + chat history`

**PR description:**

What/why: Phase 4.1 — replaces the deprecated `@google/generative-ai` SDK with the official `@google/genai` and turns `/api/ai` into a streaming endpoint with conversation context, per the approved decision recorded in `docs/PLAN.md`.

- `/api/ai` now uses `ai.models.generateContentStream` (model `gemini-3.8-flash`, existing `GEMINI_API_KEY` env — no new vars) and returns an SSE stream of token/done/error events.
- Client sends its last transcript (`{role, content}`); zod validates ≤24 messages, ≤4000 chars each, user/assistant roles, last message must be user. Server trims to 12 turns, drops leading assistant turns, maps to Gemini `user`/`model` contents, applies a Bible-study system instruction (cite book/chapter/verse, admit uncertainty, never invent verses).
- 0.2 protections kept: auth required, per-IP rate limit (429 + Retry-After), `{ error: string }` JSON for 400/429/500/503. Pre-stream failures return JSON; mid-stream failures emit an SSE error event.
- `AiChat` rewritten: transcript UI (react-markdown for assistant), incremental token append, Stop button (AbortController; aborts on unmount/drawer close), auto-scroll that yields to manual scrolling, `aria-live="polite"` state announcements (not per token), 429 wait hint, inline error with Retry. Guests unchanged (401 → inline error).
- Removed dead `askAI`/`aiPromptSchema`; no other routes, auth, schema, or design tokens touched.

How verified: `pnpm lint` (0 errors), `pnpm typecheck`, `pnpm test` (86 tests — new coverage for the zod schema, history trim/map, mocked Gemini stream, and the client SSE reader), `pnpm build` — chapter route still `●` SSG/ISR (not `ƒ`); grep confirms no `@google/*` code in `.next/static` client chunks (SDK only in the server route bundle).

Checklist:
- [x] API key never reaches client or logs
- [x] Rate limit + zod validation preserved
- [x] Streaming works end-to-end (verify manually in dev: open drawer, ask a question, watch tokens, try Stop)
- [x] Chapter route ISR intact; bundle diet intact
- [x] Tests added for schema, history mapping, stream helpers

**Base branch:** `develop`
