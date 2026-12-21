# Changelog

All notable user-visible changes are summarized here by release. Versions
follow `package.json`; this project does not tag GitHub releases.

## 0.1.0 — 2026-12-21

First feature-complete release: the full Phases 0–5 roadmap
(`docs/PLAN.md`) shipped — bug fixes and hardening, server-first rendering
and SEO, performance, engagement features, the AI study assistant, and the
test/CI/Lighthouse infrastructure.

### Reading & navigation

- Browse all 66 books, every chapter and verse; guests can read any chapter
  without an account.
- Server-rendered pages with per-page titles/descriptions, canonical URLs,
  sitemap, robots.txt, JSON-LD, and a web manifest.
- Prev/next chapter navigation across book boundaries; verse deep links
  (`#verse-N`, `?verse=N`); copy and share verse buttons; reading progress bar.
- Verse of the Day with a deterministic offline fallback.

### Search

- Reference-aware search ("John 3:16", "1 Corinthians 13:4", "Song of
  Solomon 2:1") with a "Go to" deep-link card, keyword results, recent
  searches, "/" keyboard shortcut, and loading/empty/error states.

### Accounts & personalization

- Email/password signup and login plus Google OAuth (Auth.js v5, JWT
  sessions, Prisma/Postgres).
- Favorites and rich-text verse notes (Slate editor) with optimistic
  updates, inline confirm/error states, and a favorites page.

### AI study assistant

- Streaming Gemini chat with actions: explain a verse, cross-references,
  summarize your notes on a chapter (uses your own saved notes).
- Persistent conversation history for signed-in users (new `Conversation` /
  `Message` models); rate-limited, zod-validated API.

### Quality & accessibility

- Fixed: multi-word reference parsing, OT/NT book split, guest chapter
  spinner, zod 400-instead-of-500 API errors, font conflict, contrast and
  button-name issues found by Lighthouse.
- Vitest unit suite (220 tests), Playwright e2e smoke suite, and Lighthouse
  CI budgets on every PR.
