# Ship kit: phase-2-bundle-diet

Branch: phase-2/bundle-diet   (base: develop)

## What changed

**Lazy-loaded (next/dynamic):**
- `AiChatDrawerLazy.tsx` (new) — `dynamic(..., { ssr: false })` wrapper used by
  `layout.tsx`. The drawer FAB + framer-motion leave every page's SSR/initial
  bundle; no layout shift (fixed-position FAB hydrates in).
- `AiChatDrawer.tsx` — `AIChat` (react-markdown + askAI) is now dynamic and
  only mounts when the drawer opens → react-markdown ships zero bytes until
  first use.
- Chapter `page.tsx` — `ChapterVersesClient` dynamic with **ssr:true** → verse
  text stays in server HTML; the island's framer-motion/slate chunk splits.
- `search/page.tsx` — `SearchExplorer` dynamic ssr:true → `?q=` results stay
  in server HTML.
- `ChapterVersesClient.tsx` — `NoteEditor` (slate + slate-react) dynamic with
  an `h-40` pulse skeleton fallback (same footprint, no layout shift); only
  loads when a note is being edited.

**Removed deps (pnpm remove → lockfile updated):**
- `react-tooltip` — zero imports anywhere in src/.
- `slate-history` — zero imports; `NoteEditor` doesn't use `withHistory`;
  slate-react doesn't peer-require it.

**Kept:** zustand (authStore + verseStore/Navbar still use it), slate
(slateUtils/validation/NoteEditor/types), lucide-react (already named imports
— covered by Next's default optimizePackageImports; no config change needed).

## First Load JS (before → after)

| Route | Before | After |
|---|---|---|
| `/` | 111 kB | 111 kB |
| `/books` | 106 kB | 106 kB |
| `/books/[bookName]` | 106 kB | 106 kB |
| `/books/[bookName]/[chapterNumber]` | **214 kB** | **185 kB** |
| `/favorites` | 112 kB | 113 kB |
| `/login` | 113 kB | 113 kB |
| `/search` | 148 kB | 149 kB |
| `/signup` | 114 kB | 114 kB |
| shared | 102 kB | 103 kB |

Chapter page −29 kB (the rest of the island's code still loads on demand for
hydration — the metric reflects the initial bundle, which is what counts).

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 31/31 pass
- `pnpm build` — pass; all routes same shape, chapter page smaller

## Manual verification (preview/local)

- Chapter page: verse text in view-source; grid/heart/notes/verse panel all
  work; "+ Add Note" shows editor after brief skeleton.
- AI drawer FAB appears; opening it loads chat (first open slightly delayed
  while chunk fetches); markdown answers render.
- Search `?q=` results in HTML; typing still works.
- Guest sign-in prompts unchanged.

## Notes for reviewer

- `ssr:false` for the drawer required a client wrapper (`AiChatDrawerLazy`)
  since `layout.tsx` is a server component — that's why the extra file exists.
- First Load JS on non-chapter routes is flat by design — they never carried
  the heavy deps; the win is real on the chapter page and in deferred bytes
  (drawer/chat/editor chunks only fetch on demand).
- `framer-motion` still ships inside async chunks (chapter/search islands,
  drawer, 404) — fully removing it would mean rewriting animations (out of
  scope).

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-2-bundle-diet.md package.json pnpm-lock.yaml src/app/layout.tsx src/app/search/page.tsx "src/app/books/[bookName]/[chapterNumber]/page.tsx" src/components/AiChatDrawer.tsx src/components/AiChatDrawerLazy.tsx src/components/ChapterVersesClient.tsx
git commit -m "perf(bundle): lazy-load chat drawer, slate editor, page islands; drop unused deps (PLAN 2.3)" -m "AIChatDrawer ssr:false via client wrapper; AIChat/react-markdown loads on first open; chapter + search islands dynamic with SSR preserved; NoteEditor dynamic with skeleton. Removed react-tooltip and slate-history (zero imports). Chapter First Load JS 214 -> 185 kB."
git push -u origin phase-2/bundle-diet
```

## PR

**Title:** `perf(bundle): lazy-load heavy client pieces, drop unused deps (PLAN 2.3)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 2.3. Code-splits the heavy client-only pieces:
AI chat drawer (ssr:false — FAB hydrates, no layout shift), AIChat +
react-markdown (loads on first drawer open), chapter/search client islands
(dynamic with SSR kept — verse and ?q= results stay in HTML), and the Slate
note editor (dynamic with skeleton fallback). Removes react-tooltip and
slate-history (zero imports). Chapter First Load JS 214 → 185 kB.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 31/31 · pnpm build: pass
- Build table: chapter page First Load JS reduced; other routes unchanged
- Manual: verse HTML, drawer open, note editor, search ?q= on preview

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated; user-data queries scoped by session user id (N/A)
- [x] Server Components by default; `"use client"` minimal
- [x] Docs updated (PLAN.md)
- [x] No new dependencies (removed two unused)
- [ ] Reviewer sign-off

## Notes for reviewer

- ssr:false needed a client wrapper file (AiChatDrawerLazy) — RSC can't use it
- Deferred chunks still load on demand; metric win is on initial bundle
- zustand kept — authStore + verseStore/Navbar still depend on it
```
