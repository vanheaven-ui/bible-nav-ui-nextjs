# Ship kit: phase-3-search-ux

Branch: phase-3/search-ux   (base: develop)

## What changed

- `src/lib/bibleApi.ts` — `parseBibleReference(query)` (canonical book via
  BOOK_ORDER case-insensitive + REFERENCE_ALIASES/BOOK_ALIASES, chapter
  validated against BOOK_CHAPTERS, optional `:verse`) and
  `buildChapterVerseHref(ref)` → `/books/<Book>/<ch>[#verse-N]` with
  encoded book names.
- `src/lib/bibleApi.ts` — **keyword search fix**: the SuperSearch keyword
  endpoint was wrong (`/api/search?query=` → 404). Per
  api.biblesupersearch.com/documentation it is the API root with a `search`
  param: `/api?bible=<v>&search=<q>`. Response shape corrected to the real
  nested `results[].verses.<bible>.<chapter>.<verse>.text` (was a flat
  `{book,chapter,verse,text}` that never matched). `fetchJsonOutcome` added
  so callers see HTTP status + body: genuine empty (SuperSearch 400 +
  "no results" error) → `[]`; any other non-2xx or network failure →
  throws → page/client show the error state with Retry (previously every
  failure collapsed to the empty state). Reference path made strict too.
  12h caching on chapter/books fetches, timeouts, alias normalization, and
  the bible-api.com fallback all preserved.
- `src/lib/recentSearches.ts` (new) — localStorage recent searches, max 5,
  case-insensitive dedupe, newest-first, every access try/catch-guarded.
- `src/app/search/page.tsx` — empty results now pass `initialEmpty` instead
  of masquerading as an error; real errors still pass `initialError`.
- `src/components/SearchExplorer.tsx`:
  - "Go to <Book> <ch>:<v>" card (gold, real `Link`) shown whenever the query
    parses as a valid reference — alongside keyword results.
  - Result cards are now real `Link`s to chapter deep-links (were
    click-only `<li>`s) — keyboard accessible, focus-visible ring.
  - Recent searches (max 5) + Clear button + example chips
    ("John 3:16" / "love") in the idle state; recorded on Enter and on
    result click.
  - "/" focuses the input from anywhere except inputs/textareas/selects/
    contenteditable (with visible kbd hint); Escape clears the query or
    blurs the input.
  - States announced: loading `role="status"`, error `role="alert"` +
    Retry button (retry nonce re-runs the debounced fetch), empty state with
    suggestions `role="status"`. Debounce, `?q=` SSR results, and the
    first-fetch skip all preserved.
- `src/lib/homeFeatures.ts` (new) + `src/components/HomeFeatures.tsx` —
  homepage feature-card list and auth filter extracted to a pure helper.
  Fix: "Quick Search" was `authRequired: true`, hiding it from guests even
  though `/search` is public; now `false`. "Manage Favorites" changed
  `false → true` so auth gating applies only to favorites/notes-type cards.
  Card style/order/layout unchanged; homepage stays `○` static.

## Tests

- `bibleApi.test.ts` +6: parser (simple/multi-word/aliases/case,
  out-of-range, non-references) and href builder (encoding, #verse-N).
- `recentSearches.test.ts` +6: unavailable storage, dedupe, max-5 cap,
  empty query, corrupt stored JSON, clear.
- `homeFeatures.test.ts` +4: guest sees Quick Search/Explore Books, guests
  don't see Manage Favorites, signed-in sees all, Quick Search href.
- `bibleApi.test.ts` +4 `searchBibleVerses` (mocked fetch): correct
  `/api?bible=&search=` URL + nested→flat mapping (incl. multi-verse),
  400 "no results" → `[]`, 500 → throws, network failure → throws.

## Verification

- `pnpm lint` — 0 errors (4 pre-existing warnings)
- `pnpm typecheck` — pass
- `pnpm test` — 59/59 pass
- `pnpm build` — pass; chapter route still `●` (SSG/ISR), `/search` still `ƒ`

## Manual verification (preview/local)

- Type `John 3:16`, `1 Corinthians 13:4`, `Song of Solomon 2:1` → "Go to"
  card appears with correct encoded link; `John 999:1` → no card, keyword
  search runs.
- Press `/` anywhere → input focuses; Escape clears/blurs.
- Search, press Enter, clear input → recent appears; Clear works;
  blocked localStorage → no crash.
- Result cards are tabbable links; error state shows Retry.
- Homepage as guest: "Quick Search" card visible next to "Explore Books";
  "Manage Favorites" hidden. Signed in: all three cards show.
- Keyword search "love" returns verses (verified live:
  `api.biblesupersearch.com/api?bible=kjv&search=love` → 200, 547 hits);
  nonsense term shows empty state; stop network → error + Retry.

## Notes for reviewer

- Verse result links now use `#verse-N` (was `?verse=N`) via the shared
  builder — the chapter page supports both; `?verse=` still works.
- Recent searches record on Enter/result-click only (not every debounce) to
  avoid spamming storage.
- PLAN 3.1 copy/share + progress bar remain deferred to
  `phase-3/reading-experience-2`.

## Commands

```
git add -- docs/PLAN.md docs/pr-drafts/phase-3-search-ux.md src/lib/bibleApi.ts src/lib/bibleApi.test.ts src/lib/recentSearches.ts src/lib/recentSearches.test.ts src/lib/homeFeatures.ts src/lib/homeFeatures.test.ts src/app/search/page.tsx src/components/SearchExplorer.tsx src/components/HomeFeatures.tsx
git commit -m "feat(search): reference-aware results, recent searches, keyboard shortcut (PLAN 3.2)" -m "parseBibleReference + buildChapterVerseHref power a Go-to deep-link card alongside keyword results; result cards become real Links. Recent searches (localStorage, max 5, deduped, guarded). '/' focuses input, Escape clears. Loading/empty/error states announced via aria-live with Retry. Empty vs error now distinguished server-side. Keyword search fixed: SuperSearch endpoint is /api?search= (was /api/search?query= → 404); response mapped from nested verses.bible.chapter.verse shape; non-2xx upstream now throws → error+Retry instead of empty state. Homepage: Quick Search card ungated for guests; Manage Favorites gated to signed-in users (feature list extracted to src/lib/homeFeatures.ts with tests)."
git push -u origin phase-3/search-ux
```

## PR

**Title:** `feat(search): reference-aware results, recents, "/" shortcut (PLAN 3.2)`

**Base:** `develop`

**Description:**

```markdown
## What & why

Implements docs/PLAN.md → 3.2. Search now understands Bible references
end-to-end: "John 3:16"/"1 Corinthians 13:4"/"Song of Solomon 2:1" show a
"Go to" deep-link card (validated against BOOK_CHAPTERS) alongside keyword
results. Adds recent searches (localStorage, max 5, deduped, try/catch),
"/" to focus + Escape to clear, and proper loading/empty/error states with
aria-live announcements and a Retry button. Result cards are now semantic
links to chapter deep-links. Also fixes the homepage feature cards:
"Quick Search" was wrongly hidden from guests (authRequired flag);
card data/filter extracted to src/lib/homeFeatures.ts with tests, and
"Manage Favorites" is now gated to signed-in users.

## How verified

- pnpm lint: 0 errors · pnpm typecheck: pass · pnpm test: 59/59 · pnpm build: pass
- Chapter route still ● ISR; /search still ƒ per-query
- 20 new unit tests (parser, href builder, recent searches, home features,
  searchBibleVerses mapping + error paths)
- Keyword endpoint verified live: /api?bible=kjv&search=love → 200, verses
- Manual: reference + keyword queries, "/" shortcut, recents, states

## Checklist

- [x] Scope matches one PLAN item; no drive-by changes
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [x] No `any`, `console.log`, `alert()`/`confirm()` added
- [x] Inputs validated (reference parser bounds chapters)
- [x] Server Components by default; `"use client"` minimal
- [x] Docs updated (PLAN.md)
- [x] No new dependencies or env vars
- [ ] Reviewer sign-off

## Notes for reviewer

- Result links switched from ?verse= to #verse-N via shared href builder —
  chapter page supports both
- Recents record on Enter/result click, not per debounce
- Keyword search now hits `api.biblesupersearch.com/api?bible=&search=`
  (docs-verified); note the API caps at ~1000 hits/day/IP
- SuperSearch signals "no results" as HTTP 400 — handled explicitly;
  other non-2xx now throws so the UI shows error+Retry instead of empty
- 3.1 copy/share + progress bar still deferred to reading-experience-2
```
