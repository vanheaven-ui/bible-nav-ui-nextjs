# Architecture

Bible Nav is a Next.js 15 App Router app. Guests read and search without an account; signed-in users get favorites, notes, and a persistent AI study assistant. Bible text comes from public third-party APIs; user data lives in PostgreSQL via Prisma.

## Folder map

```
src/
  app/                  # App Router routes
    page.tsx            # Home (server component + client islands)
    books/              # /books, /books/[bookName], /books/[bookName]/[chapterNumber]
    search/             # /search (dynamic; ?q= SSR results)
    login|signup|favorites/
    api/                # Route handlers: auth, signup, favorites, notes, ai
    layout.tsx          # Root layout: fonts, nav, footer, global metadata, bg preload
    sitemap.ts robots.ts manifest.ts icon.svg   # SEO/PWA
  components/           # Shared UI (Navbar, VerseCard, SearchExplorer, AiChat*, …)
  lib/                  # bibleApi, auth, prisma, gemini, validation, rateLimit, … (+ tests)
  hooks/                # useVerse (verse-of-day client refresh)
  store/                # zustand stores: authStore, verseStore, aiDrawerStore
  middleware.ts         # X-Robots-Tag: noindex on /search?q=
e2e/                    # Playwright smoke tests + server-side upstream mock
prisma/                 # schema.prisma + migrations
scripts/                # lhci-summary.mjs (CI job summary)
docs/                   # PLAN, AUDIT, workflow, prompts, pr-drafts
```

## Rendering & caching

- **Server Components by default.** Pages fetch Bible data on the server; interactive parts (favorites, notes, verse panel, AI drawer, search box) are small `"use client"` islands, several via `next/dynamic`.
- **ISR:** the chapter route uses `revalidate = 43200` (12h) with `generateStaticParams → []` — chapters render on demand then cache.
- **Bible API cache:** `fetch` calls in `src/lib/bibleApi.ts` use `next: { revalidate: 43200 }`; verse-of-day has a deterministic static fallback list so the homepage never depends on the upstream.
- **Search** `/search?q=` is server-rendered for SEO/shareability; `SearchExplorer` skips its first fetch for the same query.
- `/search` is the only dynamic page whose metadata is emitted as literal `<title>`/`<meta>` in JSX — React floats them into `<head>` (the metadata API streams into `<body>` on dynamic routes, which crawlers/Lighthouse ignore).

```mermaid
flowchart LR
  Browser -->|RSC/HTML| Next["Next.js (Vercel)"]
  Next -->|ISR 12h| Bible["bible-api.com / SuperSearch / OurManna"]
  Next -->|Prisma| PG[("PostgreSQL (Supabase)")]
  Next -->|SSE stream| Gemini["Gemini (@google/genai)"]
```

## Data sources & fallbacks

| Source | Used for | Fallback |
|---|---|---|
| bible-api.com | books, chapters, verses, reference lookup | SuperSearch → static verse list |
| api.biblesupersearch.com | keyword search | bible-api.com search |
| beta.ourmanna.com | verse of the day | deterministic daily pick from static list |

Reference parsing (`parseBibleReference`, `buildChapterVerseHref`) handles multi-word books and aliases in `src/lib/bibleApi.ts`.

## Auth

Auth.js v5 (`src/lib/auth.ts`) with `PrismaAdapter`, JWT sessions. Providers: Google OAuth + credentials (bcrypt-hashed passwords). `src/middleware.ts` is *not* auth — it only sets `X-Robots-Tag: noindex, follow` on `/search?q=`. Session is read server-side via `auth()` in API routes and client-side via `useSession`/`authStore` in components. Guests can read all public pages; `/favorites` is `noindex` and prompts sign-in.

## Data model (`prisma/schema.prisma`)

- **User** — credentials (`password`) or OAuth identity; relations cascade.
- **Account / Session / VerificationToken** — Auth.js adapter tables.
- **Favorite** — `userId`, book/chapter/verseNumber, verseText snapshot.
- **Note** — `userId`, book/chapter/verse, Slate JSON `content`.
- **Conversation / Message** — AI chat history, `userId`-scoped, cascade delete.

## API routes

All under `src/app/api/`. Auth = `auth()` session required unless noted. Validation = zod (`src/lib/validation.ts`); errors return `{ error: string }` (400 on bad input). Rate limit = in-memory fixed window per IP (`src/lib/rateLimit.ts`, default 10 req/min, 30/min for AI delete).

| Route | Methods | Auth | Notes |
|---|---|---|---|
| `/api/auth/[...nextauth]` | GET/POST | — | Auth.js handler |
| `/api/signup` | POST | — | rate-limited, zod, bcrypt |
| `/api/favorites` | GET, POST | yes | list/add by book+chapter |
| `/api/favorites/[id]` | PATCH, DELETE | yes | owner-scoped |
| `/api/notes` | GET, POST | yes | Slate content, size-capped |
| `/api/notes/[id]` | PATCH, DELETE | yes | owner-scoped |
| `/api/ai` | POST | yes | SSE stream; chat or action (`explain`, `cross-references`, `summarize-notes`); optional `conversationId` |
| `/api/ai/conversations` | GET | yes | cursor-paginated (≤20) |
| `/api/ai/conversations/[id]` | GET, DELETE | yes | owner-scoped; DELETE rate-limited |

## AI streaming flow

1. Client (`AiChat`) POSTs `{ action?, book, chapter, verse?, messages?, conversationId? }` to `/api/ai`.
2. Route validates with zod (book/chapter against `BOOK_CHAPTERS`), checks session + rate limit.
3. `src/lib/aiContext.ts` builds context server-side: verse text via cached `fetchBibleChapter`, user notes via `prisma.note.findMany` scoped to `session.user.id`.
4. `src/lib/gemini.ts` maps history to Gemini contents + system instruction; `ai.models.generateContentStream` (`gemini-3.8-flash`) streams SSE tokens to the client.
5. On stream completion the exchange is saved to `Conversation`/`Message` (partial/failed answers are never stored); the `done` event carries `conversationId`.

## Testing & CI

- **Unit:** Vitest (`pnpm test`) — 220 tests, mocked fetch/Prisma/session, fake timers. Config: `vitest.config.mts`.
- **E2E:** Playwright chromium (`pnpm test:e2e`) — 7 guest smoke tests in `e2e/smoke.spec.ts`; `e2e/mock-upstream.cjs` patches `fetch` inside the prod server process, `page.route` mocks client calls.
- **CI** (`.github/workflows/ci.yml`): lint, typecheck, build (dummy env) + e2e job on PRs to `develop`/`main`.
- **Lighthouse** (`.github/workflows/lighthouse.yml`, `lighthouserc.js`): desktop preset, 5 guest URLs × 3 runs; SEO error ≥0.95 on indexable pages, A11y error ≥0.90, warn budgets for BP/Perf/LCP/CLS; `/login` SEO warn-exempt (robots.txt disallow is intentional). Reports → `.lighthouseci/` artifacts + job summary.
