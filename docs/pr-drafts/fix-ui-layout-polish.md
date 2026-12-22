# PR draft: fix/ui-layout-polish

Base: `develop` · Branch: `fix/ui-layout-polish`

## What

Fixes the 7 reported UI layout problems at desktop (1280px) and mobile (390px). Layout/presentation only — no API, auth, schema, data-fetching, AI, search, or favorites/notes logic changes. No new dependencies or env vars.

## Root causes → fixes

1. **Empty band under header** — shared wrapper `pt-24` in `layout.tsx` *plus* each page's own top padding (books `py-16`, book page `py-12`, favorites `py-20`, search `pt-24 md:pt-32`). Now the wrapper owns header clearance once (`pt-20 lg:pt-24`), pages dropped compensating padding, and `min-h-screen` roots became `flex-1 min-h-0` — applied identically to loading, error, and not-found states so content doesn't jump.
2. **Back button hidden/low-contrast** — rendered outside the padded wrapper at `mt-4`, under the fixed header. Moved inside the wrapper; fixed `h-11` row keeps its height deterministic; `text-ivory`→`text-ink` for AA contrast on the translucent gradient.
3. **Heading lines through text** — `after:` gold underline had no `top` offset (computed `top: 0`). Added `after:top-full` on the two `/books` h2s and the book-page h1.
4. **Auth pill overflow** — desktop guest pill was `flex-col w-28` ≈ 80px tall inside the 64px ribbon. Now `flex-row gap-1 px-3` side-by-side (per review feedback, not shrunk); measured 163×43px, fully inside the 76px ribbon.
5. **Cut-off book names** — `truncate` on name spans → `break-words` + `text-center` (Deuteronomy/Ecclesiastes verified un-truncated).
6. **FAB covering content/footer** — `bottom-8` put the AI button over the 64px footer. Moved to `bottom-20` (clears footer by 16px; `pb-20` wrapper clearance keeps last items clear — verified with `elementFromPoint` at scroll bottom). SearchExplorer's back-to-top shared the same spot → moved to `bottom-40`.
7. **Dev overlay "1 Issue"** — Auth.js `[auth][warn][debug-enabled]` warning forwarded to the dev overlay; dev-only and intentional (`debug: NODE_ENV === "development"`). Reported only — auth code out of scope.

## Chapter page (per review feedback)

Scroll area was `h-screen` starting below the header → double scrollbar. Now sized to remaining height via `h-[calc(100dvh-17.25rem)] sm:…-17.75rem lg:…-18.75rem` matching wrapper chrome (pt + fixed back row + pb-20 + h-16 footer); loading state mirrors it. Verified: `documentElement` not scrollable, verse list scrolls internally, sticky title intact.

## Verified

- Playwright measurements + screenshots at 1280px & 390px, all routes (`/`, `/books`, `/books/Deuteronomy`, `/books/John/3`, `/search`, `/search?q=`, `/login`, `/favorites`, 404), top + scrolled-bottom, signed-out.
- Back button visible below header on every route (top ≈113px desktop / ≈91px mobile vs header bottom 76/64).
- `pnpm lint` 0 errors · `pnpm typecheck` · `pnpm test` 220/220 · `pnpm test:e2e` 7/7 · `pnpm build` clean — chapter route still `●` (SSG/ISR).

## Manual verification needed

- **Signed-in views** — no credentials available; auth pill becomes a single Logout button (same row layout). Please eyeball `/favorites` and the nav while signed in.
- Dev overlay "1 Issue" is expected in `pnpm dev` (Auth.js debug warning).

## Other issues noticed (not fixed)

- `/search?q=` auto-scrolls to results on load (existing SearchExplorer behavior) — Back button sits above the fold until the user scrolls up.
- `not-found` page has ~200–340px of document scroll on both widths (centered content + bottom padding).

## Ship kit

```
git add -- src/app/layout.tsx src/app/page.tsx src/app/not-found.tsx src/app/search/page.tsx src/app/favorites/page.tsx "src/app/books/page.tsx" "src/app/books/[bookName]/page.tsx" "src/app/books/[bookName]/loading.tsx" "src/app/books/[bookName]/error.tsx" "src/app/books/loading.tsx" "src/app/books/error.tsx" "src/app/books/[bookName]/[chapterNumber]/loading.tsx" "src/app/books/[bookName]/[chapterNumber]/error.tsx" src/app/login/page.tsx src/app/signup/page.tsx src/components/BackButton.tsx src/components/Navbar.tsx src/components/ChapterVersesClient.tsx src/components/AiChatDrawer.tsx src/components/SearchExplorer.tsx docs/PLAN.md docs/pr-drafts/fix-ui-layout-polish.md
git commit -m "fix(ui): layout polish — header gap, back button, heading underlines, auth pill, FAB clearance"
git push -u origin fix/ui-layout-polish
```

PR title: `fix(ui): layout polish — header gap, back button, underlines, auth pill, FAB` · base: `develop`
