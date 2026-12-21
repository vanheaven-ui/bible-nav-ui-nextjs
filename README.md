# Bible Nav

A Bible reading and study app: browse every book and chapter, search by reference or keyword, save favorites and notes, get a daily verse, and study with an AI assistant. Built with Next.js — guests can read; accounts unlock personalization.

**Live:** https://bible-nav-ui-nextjs.vercel.app

## Features

- Browse all 66 books, chapters, and verses
- Search by reference ("John 3:16") or keyword
- Verse of the Day
- Accounts via email/password or Google OAuth (Auth.js)
- Favorites and verse notes (rich text, Slate editor)
- AI study assistant powered by Gemini
- Responsive, scripture-themed UI

## Tech stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS, Framer Motion
- **Auth:** Auth.js (next-auth v5) + Prisma adapter — JWT sessions
- **Database:** PostgreSQL (Supabase) via Prisma ORM
- **AI:** Google Gemini (`@google/generative-ai`)
- **Bible data:** bible-api.com, Bible SuperSearch API, OurManna (daily verse)
- **Hosting:** Vercel

## Getting started

Requires Node.js 20+ and [pnpm](https://pnpm.io) (`corepack enable` works).

```bash
git clone https://github.com/vanheaven-ui/bible-nav-ui-nextjs.git
cd bible-nav-ui-nextjs
pnpm install
cp .env.example .env   # fill in the values below
pnpm exec prisma migrate dev
pnpm dev
```

Open http://localhost:3000.

## Environment variables

See `.env.example`. Summary:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection (Prisma) |
| `DIRECT_URL` | Direct Postgres connection for migrations (Supabase) |
| `NEXTAUTH_SECRET` | Auth.js session secret (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` | App URL (`http://localhost:3000` in dev) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `GEMINI_API_KEY` | Google AI Studio key for the study assistant |

## Scripts

```bash
pnpm dev          # dev server (Turbopack)
pnpm build        # prisma generate + production build
pnpm start        # run production build
pnpm lint         # ESLint
pnpm typecheck    # tsc --noEmit
pnpm test         # unit tests (added in Phase 5, docs/PLAN.md)
pnpm migrate:dev  # prisma migrate dev
pnpm migrate:deploy
```

## Project docs

- [`AGENTS.md`](AGENTS.md) — rules for coding agents (and contributors using them)
- [`docs/AUDIT.md`](docs/AUDIT.md) — verified audit findings
- [`docs/PLAN.md`](docs/PLAN.md) — phased improvement roadmap
- [`docs/workflow.md`](docs/workflow.md) — how work flows from plan → PR → release

## Roadmap

- [x] Book/chapter/verse navigation and search
- [x] Email/password + Google OAuth
- [x] Favorites and notes
- [x] AI-assisted study (Gemini)
- [x] Verse of the Day
- [ ] Multi-language support
- [ ] Reading plans and devotionals
- [ ] Offline support
- [ ] Server-rendered pages + SEO (see `docs/PLAN.md` Phase 1)

## Contributing

See [`docs/workflow.md`](docs/workflow.md). Branch from `develop`, keep PRs small, and fill in the PR template. Issues and `docs/PLAN.md` are the source of truth for work.

## License

MIT — see [LICENSE](LICENSE).
