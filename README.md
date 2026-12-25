# 📜 Bible Nav App

A Bible reading and study app: browse every book, chapter, and verse; search by reference or keyword; save favorites and notes; get a daily verse; and study with an AI assistant. Guests can read everything — accounts unlock personalization.

## Demo

![Demo: searching for John 3:16, opening the chapter, copying a verse, and navigating to the next chapter](docs/assets/demo.gif)

## Features

- Browse all 66 books, every chapter and verse (server-rendered, SEO-friendly)
- Search by reference ("John 3:16", "1 Corinthians 13:4") or keyword, with recent searches and a "/" shortcut
- Verse of the Day with deterministic daily fallback
- Prev/next chapter navigation across book boundaries, verse deep links (`#verse-N`, `?verse=N`), copy/share verse
- Reading progress indicator
- Accounts via email/password or Google OAuth (Auth.js v5, JWT sessions, Prisma adapter)
- Favorites and rich-text verse notes (Slate editor) with optimistic UI
- AI study assistant (Gemini, streaming): explain a verse, cross-references, summarize your notes, persistent conversations
- Responsive, scripture-themed UI; sitemap, robots.txt, per-page metadata, JSON-LD

## Tech stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS, Framer Motion
- **Auth:** Auth.js (`next-auth` v5 beta) + `@auth/prisma-adapter`
- **Database:** PostgreSQL (e.g. Supabase) via Prisma ORM
- **AI:** Google Gemini (`@google/genai`)
- **Bible data:** bible-api.com, Bible SuperSearch API, OurManna (daily verse) — all fetched server-side with fallbacks
- **Hosting:** Vercel
- **Tests/CI:** Vitest (unit), Playwright (e2e), Lighthouse CI budgets

## Quick start

Requires **Node.js 20+** and **pnpm 10** (`corepack enable` provides the pinned `pnpm@10.18.2`).

```bash
git clone https://github.com/vanheaven-ui/bible-nav-ui-nextjs.git
cd bible-nav-ui-nextjs
pnpm install
cp .env.example .env.local   # fill in values (see table below)
pnpm exec prisma migrate deploy   # requires a real DATABASE_URL — skip for guest-only reading
pnpm dev
```

Open http://localhost:3000 — guest reading works immediately (skip the migrate step if you have no database yet). For accounts, favorites, notes, and AI history you need a real PostgreSQL database and the auth/AI env vars.

### Environment variables

Full annotated list in [`.env.example`](.env.example).

| Variable | Required | Purpose | Where to get it |
|---|---|---|---|
| `DATABASE_URL` | For accounts/features | Postgres connection (Prisma, pooled) | Supabase dashboard → Connect |
| `DIRECT_URL` | For migrations | Direct Postgres connection (bypasses pooler) | Same dashboard, "direct" string |
| `AUTH_SECRET` | For auth | Session encryption secret | `openssl rand -base64 32` |
| `NEXTAUTH_SECRET` | Optional | Legacy alias for `AUTH_SECRET` | Same as above |
| `NEXTAUTH_URL` | For auth in dev | App URL for auth callbacks | `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | For Google login | OAuth credentials | Google Cloud Console → Credentials |
| `GEMINI_API_KEY` | For AI assistant | Gemini API key | Google AI Studio |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical site URL for SEO | Your production domain; falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then localhost |

`VERCEL_PROJECT_PRODUCTION_URL` is set automatically on Vercel — don't set it yourself.

## Scripts

```bash
pnpm dev            # dev server (Turbopack)
pnpm build          # prisma generate + production build
pnpm start          # run production build
pnpm lint           # ESLint
pnpm typecheck      # tsc --noEmit
pnpm test           # unit tests (Vitest, 220 tests)
pnpm test:e2e       # Playwright smoke tests (builds + starts prod server)
pnpm test:e2e:ui    # Playwright UI mode
pnpm lhci           # Lighthouse CI: collect + assert budgets + reports
pnpm migrate:deploy # apply migrations to DATABASE_URL
pnpm migrate:dev    # create a new migration (dev only)
```

## Tests & CI

- **Unit:** `pnpm test` — Vitest, mocked fetch/Prisma/session, no network or DB.
- **E2E:** `pnpm test:e2e` — Playwright chromium, 7 guest smoke tests; Bible upstreams mocked server-side (`e2e/mock-upstream.cjs`), client calls via `page.route`.
- **CI** (`.github/workflows/ci.yml`): lint + typecheck + build with dummy env on PRs to `develop`/`main`, plus the e2e job.
- **Lighthouse** (`.github/workflows/lighthouse.yml` + `lighthouserc.js`): SEO/A11y/BP/Perf budgets on 5 guest pages, desktop preset, reports as artifacts and a job-summary score table. Run locally with `pnpm build && pnpm lhci`.

## Project docs

- [`AGENTS.md`](AGENTS.md) — rules for coding agents and contributors
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — how the app is put together
- [`docs/AUDIT.md`](docs/AUDIT.md) — verified audit findings
- [`docs/PLAN.md`](docs/PLAN.md) — phased improvement roadmap (all phases shipped)
- [`docs/workflow.md`](docs/workflow.md) — how work flows from plan → PR → release
- [`CHANGELOG.md`](CHANGELOG.md) — release notes

## Known limitations

- **In-memory rate limiting** — per server instance only; resets on deploy and doesn't share state across instances. Swap for Redis/Upstash before horizontal scaling (`src/lib/rateLimit.ts`).
- **Lighthouse CI is desktop-only** — one preset per `lhci collect`; no mobile runs yet.
- **Chapter 404s are soft** — unknown chapters render the 404 UI but the ISR route can return HTTP 200 (`docs/PLAN.md` 5.2 note).
- **Bible data depends on third-party APIs** — bible-api.com / SuperSearch / OurManna; static fallbacks cover verse-of-day and reference parsing, but keyword search needs the upstreams reachable.
- **AI answers can be wrong** — the assistant cites verses but isn't infallible; it can hallucinate references outside its context.

## Contributing

See [`docs/workflow.md`](docs/workflow.md). Branch from `develop`, keep PRs small, and fill in the PR template. Issues and `docs/PLAN.md` are the source of truth for work.

## License

MIT — see [LICENSE](LICENSE).
