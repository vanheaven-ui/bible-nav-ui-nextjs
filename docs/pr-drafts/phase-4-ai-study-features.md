## Ship kit: phase-4-ai-study-features
Branch: phase-4/ai-study-features   (base: develop)

```
git add -- docs/PLAN.md src/app/api/ai/route.ts src/app/layout.tsx src/components/AiChat.tsx src/components/AiChatDrawer.tsx src/components/ChapterVersesClient.tsx src/lib/aiChat.test.ts src/lib/aiContext.test.ts src/lib/aiContext.ts src/lib/aiStream.ts src/lib/bibleApi.test.ts src/lib/bibleApi.ts src/lib/gemini.ts src/lib/slateUtils.test.ts src/lib/slateUtils.ts src/lib/validation.ts src/store/aiDrawerStore.ts docs/pr-drafts/phase-4-ai-study-features.md
git commit -m "feat(ai): context-aware study actions — explain verse, cross-references, notes summary (PLAN 4.2 Part A)"
git push -u origin phase-4/ai-study-features
```

**PR title:** `feat(ai): context-aware study actions — explain verse, cross-references, notes summary`

**PR description:**

What/why: Phase 4.2 Part A — adds the three context-aware AI actions. The client sends only structured context (`{action, book, chapter, verse?}`); the server builds the prompt and fetches all data itself, so verse text and notes are never client-supplied. Conversation persistence (Part B) is intentionally excluded — it needs a Prisma migration.

- `aiActionRequestSchema`: zod discriminated union; book/chapter validated against `BOOK_CHAPTERS`, verse positive int → 400 on failure.
- `src/lib/aiContext.ts`: explain/cross-references fetch verse text via cached `fetchBibleChapter` (verse-not-found → 400, upstream failure → 500). Summarize-notes queries `prisma.note` scoped to `session.user.id` (30 most recent + truncation probe, ~2000 chars/note via `noteContentToPlainText`, delimited NOTE blocks marked as data-not-instructions, empty → friendly canned reply with no model call). Truncation surfaces via a `meta` SSE event → UI notice.
- `linkifyBibleReferences` in bibleApi turns "Book ch:v" mentions in streamed markdown into `/books/<Book>/<ch>#verse-N` links (plain text fallback when unparseable).
- UI: new `aiDrawerStore` (zustand) shares drawer open state + chapter page context. `AIChatDrawer` moved inside `ClientAuthWrapper`/`SessionProvider` in `layout.tsx` so `useSession` works in the drawer; notes-summary button gated on `status === "authenticated"`. Buttons: verse panel (Explain / Cross-references), chapter header (Summarize my notes — signed-in only), drawer empty state (all three, context permitting). Context chip ("Explain: John 3:16") shown above the transcript.
- All 4.1 protections preserved: auth, per-IP rate limit, `{error}` JSON, SSE streaming, Stop/abort, retry fix. Guests: explain/xref keep the existing 401 behavior; notes summary hidden.
- No schema changes, no new deps, no new env vars. Chapter route stays ISR; no `@google/*` in client bundle (verified in build output).

How verified: `pnpm lint` (0 errors), `pnpm typecheck`, `pnpm test` (108 tests — new: action schema, context builder incl. truncation/empty-notes/verse-errors, Slate→text, linkify), `pnpm build` — chapter route `●` SSG not `ƒ`.

Checklist:
- [x] Server-built prompts; client sends structure only
- [x] Notes scoped by session.user.id, delimited as data, truncation flagged
- [x] References linkify to chapter deep-links
- [x] ISR + bundle diet intact
- [ ] Manual: click each action on a chapter page (signed in + guest), verify streaming, chip, Stop, cross-ref links

**Base branch:** `develop`
