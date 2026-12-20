# Ship kit: phase-4/ai-conversations

Branch: `phase-4/ai-conversations` (base: `develop`)

## What

PLAN 4.2 Part B — persist AI conversations for signed-in users.

- **Schema** (one additive migration `20261220123007_add_ai_conversations`, applied to the dev Supabase Postgres): `Conversation` (userId→User Cascade, title, book/chapter/verse/action context, `@@index([userId, updatedAt])`) and `Message` (conversationId→Conversation Cascade, role, content). No changes to existing models.
- **`/api/ai`**: optional cuid `conversationId` on chat + action requests (zod); ownership verified → `404 {error}`; exchange saved **only after the stream completes** — failures/aborts/partial answers are never stored; save errors are logged server-side and never break the answer. `done` SSE event returns the `conversationId`.
- **New routes**: `GET /api/ai/conversations` (cursor-paginated, ≤20), `GET`/`DELETE /api/ai/conversations/[id]` — all `session.user.id`-scoped, zod-validated, `{error}` shape; DELETE rate-limited.
- **Caps**: 100 messages/conversation, 20k chars/message stored, auto-title from first user message or action label.
- **UI**: History list + New chat in the AI drawer (authenticated only), open-to-continue, inline delete confirm (Cancel-focused), loading/error/empty states, 44px touch targets. Guests see no History.

## Why

Continuity for signed-in users — the portfolio differentiator is AI grounded in the user's own notes; persisted conversations make study sessions resumable.

## Deploy step (required before/with release)

Apply the migration to the production database **before** deploying this code:

```bash
pnpm migrate:deploy   # runs `prisma migrate deploy` — needs DATABASE_URL + DIRECT_URL in the deploy env
```

The migration is additive only (two new tables + indexes); it is safe to run ahead of the code deploy.

## How verified

- `pnpm lint` ✅ (0 errors, 4 pre-existing warnings)
- `pnpm typecheck` ✅
- `pnpm test` ✅ 131/131 — schema validation, ownership scoping, save-after-success (not saved on mid-stream failure), title generation, stream `conversationId` passthrough
- `pnpm build` ✅ — `/books/[bookName]/[chapterNumber]` still `●` SSG; no `@google/*` or `@prisma/*` in `.next/static` client chunks

## Manual verification

- Sign in → ask a question → reload drawer → History shows the chat → reopen it → send a follow-up (continues same conversation).
- Delete a chat via the inline confirm; verify it's gone after refresh.
- Guest: no History UI; AI actions still show the sign-in prompt.

## Checklist

- [x] No changes to existing models/columns; one additive migration
- [x] No new dependencies or env vars
- [x] All queries scoped by `session.user.id`; `{error}` shape; generic 500s
- [x] Chapter route ISR preserved; no server SDKs in client bundle
- [x] Guests unaffected

```
git add -- docs/PLAN.md prisma/schema.prisma prisma/migrations/migration_lock.toml prisma/migrations/20261220123007_add_ai_conversations src/app/api/ai/route.ts src/app/api/ai/route.test.ts src/app/api/ai/conversations src/components/AiChat.tsx src/lib/aiChat.test.ts src/lib/aiConversations.test.ts src/lib/aiConversations.ts src/lib/aiStream.ts src/lib/validation.ts docs/pr-drafts/phase-4-ai-conversations.md
git commit -m "feat(ai): persist conversations — history list, resume, delete (PLAN 4.2 Part B)"
git push -u origin phase-4/ai-conversations
```

PR title: `feat(ai): persist conversations — history list, resume, delete`
Base: `develop`
