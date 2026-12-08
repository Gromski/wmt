# Phase 5: Record-shop redesign - Pattern Map

**Mapped:** 2026-12-08
**Files analyzed:** 41 (new or modified)
**Analogs found:** 33 / 41 (8 are greenfield browser or sketch ports)

All analog paths below are git-tracked (verified with `git ls-files`), including the sketch sources under `.claude/skills/sketch-findings-warwick-massive-tunage/sources/`.

Where this file and RESEARCH differ, CONTEXT D-18..D-20 win:
- Overlap weights are `0.4 genre + 0.3 decade + 0.3 artist` (D-18).
- Year chips 2022/2023 reuse `#c23a25` / `#187559` (D-19).
- three is pinned to `0.187.0`, with matching `@types/three@0.187.0` (D-20).
- RESEARCH's "keep live 0.7/0.3 formula" and "pin 0.180" recommendations are superseded.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `lib/sleeve-title.ts` (+test) | utility | transform | `lib/repeats.ts` + `lib/repeats.test.ts` | exact (pure-module and test pattern) |
| `lib/artwork.ts` (+test) | utility | transform | `lib/apple-link-overrides.ts` (+test) | role-match |
| `lib/artwork-backfill.ts` (+test) | service | batch | `lib/apple-music-client.ts` `fetchCatalogSongs` | role-match |
| `lib/year-colors.ts` (+test) | config | transform | `lib/contributor-colors.ts` | exact |
| `lib/contributor-colors.ts` (mod) | config | transform | itself | exact |
| `lib/similarity.ts` + `similarity.test.ts` (mod, D-18) | utility | transform | itself | exact |
| `lib/crates.ts`, `lib/transition-mode.ts`, `lib/round-prompts.ts`, `lib/genre-families.ts`, `lib/sleeve-layout.ts`, `lib/contrast.test.ts` (+tests) | utility | transform | `lib/wrapped.ts` + `lib/repeats.test.ts` | role-match |
| `lib/sleeve-cache.ts`, `lib/sleeve-fonts.ts`, `lib/arrival.ts` | utility | event-driven (client singleton) | `components/ThemeToggle.tsx` mounted-guard idea; sketch `themes/mosaic.js` | partial |
| `db/schema.ts` (+`artworkUrl`) | model | CRUD | `tracks.youtubeUrl` line in same file | exact |
| `app/api/artwork-backfill/route.ts` | route | request-response (admin batch) | `app/api/apple-link-overrides/route.ts` | exact |
| `app/api/import/route.ts` (mod) | route | batch/streaming | itself | exact |
| `lib/apple-music-client.ts`, `lib/apple-catalog-match.ts` (mod) | service | request-response | themselves | exact |
| `components/ArtworkBackfillCard.tsx` | component | request-response | `components/ImportTriggerCard.tsx` | exact |
| `app/layout.tsx` (4x next/font) | config | n/a | itself (Inter setup) | exact |
| `app/globals.css` (tokens) | config | n/a | itself + sketch `themes/default.css`, `night.css` | exact |
| `components/ui/{button,card,badge,select,avatar}.tsx` (restyle) | component | n/a | themselves | exact |
| `components/sleeve/SleeveCanvas.tsx` | component | transform (canvas draw) | sketch `themes/mosaic.js`, `001-sleeve-identity` | sketch-port |
| `components/crate/CrateView.tsx`, `crate-scene.ts` | component | event-driven (WebGL) | sketch `003-crate-dig/index.html` | sketch-port |
| `components/shelf/ShelfView.tsx` | component | request-response | `components/SessionCard.tsx` + grid branch of `ArchiveClient.tsx` | role-match |
| `components/ArchiveClient.tsx` (mod: crate view) | component | request-response | itself | exact |
| `components/SessionTimeline.tsx`, `SessionCard.tsx`, `ContributorChip.tsx` (restyle) | component | n/a | themselves | exact |
| `components/gatefold/Gatefold.tsx` | component | event-driven | sketch `006-crate-to-deck/index.html` | sketch-port |
| `components/deck/*` and `app/sessions/[sessionNumber]/page.tsx` (mod) | component and page | request-response | the current session page | exact (page); sketch `004` (deck) |
| `components/analytics/*` (new wall) and `app/analytics/page.tsx` (mod) | component and page | transform | existing `components/analytics/*` and page | role-match; sketch `005` |
| `next.config.ts`, `types/react-canary.d.ts` | config | n/a | `next.config.ts` | exact |
| `components/ThemeProvider.tsx`, `ThemeToggle.tsx` | component | n/a | themselves | exact |

## Pattern Assignments

### Pure lib modules and tests: `lib/sleeve-title.ts`, `crates.ts`, `transition-mode.ts`, `round-prompts.ts`, `genre-families.ts`, `year-colors.ts`, `artwork.ts`
**Analog:** `lib/repeats.ts` and `lib/repeats.test.ts`, `lib/wrapped.ts`

Conventions:
- Plain named exports, no default or class. `import type` for cross-module types.
- Relative imports inside `lib/`, so `npx tsx` runs bare. Do NOT use `@/` in modules that have a test.
- Self-running `node:assert/strict` test with a `run()` function, executed by `npx tsx lib/x.test.ts` (`repeats.test.ts` lines 1-10):
```typescript
// repeats.test.ts — specification harness for lib/repeats.ts. Pure math, no
// DB/import-chain dependencies — runnable directly via
// `npx tsx lib/repeats.test.ts`
import assert from "node:assert/strict";
import { buildRepeatIndex, repeatedPicks, repeatKey } from "./repeats";
function run() {
  assert.equal(repeatKey("  Life On Mars  ", " Dexter Wansel "), "life on mars :: dexter wansel");
```
- Header comment style (`lib/similarity.ts` lines 1-6): states "pure math, no DB, no I/O". Copy this for every new module.
- Reference implementations are in RESEARCH Code Examples (`deriveSleeveTitle`, `artworkUrl`, `yearColors`). The 33-theme fixture table is in RESEARCH Pattern 3.
- `lib/genre-families.ts` needs a coverage test over `GENRE_MAP` and `APPLE_GENRE_MAP` from `lib/genre-whitelist.ts`. Fail loudly when a genre is missing.

### `lib/contributor-colors.ts` (config; D-11)
**Analog:** itself (lines 1-9, a `Record<initials, {bg, fg}>`).
Keep the export name `CONTRIBUTOR_COLORS` so the existing consumers still compile (`ContributorChip.tsx:7`, `WildcardRanking`, `WrappedCard`, `OverlapHeatmap`, and the `chart.tsx` comment). Switch the values to CSS-var strings (`var(--ink-mw)` and `var(--on-mw)`). Add a `PRINT_INK` hex map for canvas, three and SVG: `MW #c23a25`, `JG #2747b0`, `JS #e3a512`, `IT #187559`. Add a test asserting the `app/globals.css` `--ink-*` day hexes equal `PRINT_INK`.

### `lib/similarity.ts` and `lib/similarity.test.ts` (D-18)
**Analog:** itself. Change the knob (lines 8-11) and the blend (lines 55-65):
```typescript
export const SIMILARITY_WEIGHTS = { artist: 0.7, genre: 0.3 } as const;   // -> { genre: 0.4, era: 0.3, artist: 0.3 }
export function pairwiseSimilarity(aArtist, aGenre, bArtist, bGenre) { return SIMILARITY_WEIGHTS.artist * cosineSimilarity(aArtist, bArtist) + SIMILARITY_WEIGHTS.genre * cosineSimilarity(aGenre, bGenre); }
```
Implications:
- `pairwiseSimilarity` and `buildOverlapMatrix` (line 71) take a new decade vector. Their callers in `lib/analytics.ts` must pass `decadeProportions`.
- `lib/similarity.test.ts:64` has `assert.deepEqual(SIMILARITY_WEIGHTS, { artist: 0.7, genre: 0.3 })`. Update it together with the formula.
- Leave `PROFILE_WEIGHTS` and `divergenceRanking` (lines 18, 144-165) untouched.
- Check `lib/analytics.ts` for where `buildOverlapMatrix` is called.

### `db/schema.ts` (model)
**Analog:** line 123, `youtubeUrl: text("youtube_url"), // nullable — Finding 2; fallback tracks only`.
Add `artworkUrl: text("artwork_url"), // Apple artwork template with {w}x{h}; null for YouTube-only / not yet backfilled` after it.
Apply with `npm run db:push`, NOT `drizzle-kit generate` (the `drizzle/` folder has only the 4 Better Auth tables). Then run `npm run db:snapshot` and commit `data/archive.db` in the same commit as the query change.

### `app/api/artwork-backfill/route.ts` (route, admin batch)
**Analog:** `app/api/apple-link-overrides/route.ts`

Imports and auth gate (lines 1-33, copy exactly):
```typescript
import { headers } from "next/headers";
import * as schema from "@/db/schema";
import { generateAppleDeveloperToken } from "@/lib/apple-dev-token";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
export async function POST(request: Request) {
  // Auth gate — same as /api/import: 401 before 403, before the body is read.
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) { return Response.json({ error: "Unauthorized" }, { status: 401 }); }
  if (session.user.role !== "admin") { return Response.json({ error: "Forbidden" }, { status: 403 }); }
```
Error shape is `Response.json({ error }, { status })`. Drizzle uses `and, eq, isNull` (line 1). Write via `UPDATE tracks SET artwork_url=? WHERE apple_id=? AND artwork_url IS NULL` (idempotent, never deletes).

Catalog fetch analog: `lib/apple-music-client.ts` lines 162-190, `fetchCatalogSongs` (`CATALOG_IDS_CHUNK = 100`, dedupe, sequential chunks, `appleGet(..., devToken, userToken)`). It currently requires `userToken`. Add a dev-token-only variant or make `userToken` optional, because `fetchCatalogSong` already documents that catalog endpoints need no Music-User-Token.
Put the pure core in `lib/artwork-backfill.ts` with injected `fetchSongs` and `write`. Its test is `lib/artwork-backfill.test.ts`.

### Import capture (modify `lib/apple-music-client.ts`, `lib/apple-catalog-match.ts`, `app/api/import/route.ts`)
**Analog:** themselves. Make the changes in RESEARCH "Where it hooks into the existing import":
- `AppleLibrarySong.relationships.catalog.data[0].attributes` and `AppleCatalogSong.attributes` gain `artwork?: {url?, width?, height?}`.
- `recoveryFromSong` and `CatalogRecovery` gain `artworkUrl`.
- `rawAppleTracks` and the `trackRows` insert carry `artworkUrl` through the precedence chain catalog > override > recovery.
- Add a final top-up pass for ids still lacking art. This matters because the import does `DELETE FROM tracks` first (route.ts about line 675).
- Extend `lib/apple-catalog-match.test.ts`.
- [BLOCKING] first task: log one real `attributes.artwork` before schema work.

### `components/ArtworkBackfillCard.tsx` (component, request-response)
**Analog:** `components/ImportTriggerCard.tsx`

Copy these pieces (lines 1-30):
- `"use client"`, shadcn `Card*`/`Button`/`Progress`, `sonner` `toast`.
- Its `toastHttpError` helper, which maps 401 to "session expired" and 403 to "Only admins ...".
- `useState` for `isRunning`/`summary`/`errorLine`, shown as a result-count line.

Place it next to `ImportTriggerCard` on `app/dashboard/page.tsx`. No MusicKit is needed because the backfill uses the dev token server-side.

### `app/layout.tsx` (4x next/font)
**Analog:** itself, lines 1-8 and 19-21:
```typescript
import { Inter } from "next/font/google";
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
<body className={`${inter.variable} font-sans bg-background text-foreground antialiased`}>
```
Replace with Archivo, Archivo_Narrow, Fraunces (normal and italic) and Space_Mono (`weight: "400"`, non-variable). Use `variable: "--font-archivo"`, `--font-archivo-narrow`, `--font-fraunces`, `--font-space-mono`, and `display: "swap"`. Put the variable classes on `<html>` or `<body>`. Keep `ThemeProvider attribute="class"` and `suppressHydrationWarning`. For D-10, Archivo Narrow weight 700 comes from its variable axis (RESEARCH Pattern 2).

### `app/globals.css` (tokens)
**Analog:** itself (`@theme inline` bridge, `:root`/`.dark`), plus sketch `themes/default.css` and `themes/night.css` for token values.
Follow RESEARCH Pattern 1:
- Set radius tokens literally (`--radius-xl` is currently `calc(var(--radius)*1.4)`).
- Replace the font tokens.
- Add the `--ink-*`/`--on-*`/`--shadow-panel` bridge entries.
- Night `--destructive` is `#f76a8a` (D-12).
- Keep `--contributor-*` aliases until the consumers migrate.

### `components/ui/{button,card,badge,select,avatar}.tsx`
**Analog:** themselves. Edit the `rounded-xl`, `ring-1 ring-foreground/10` and `dark:bg-input/30` class strings. Do not re-run `shadcn init`.

### `components/ArchiveClient.tsx` (crate view)
**Analog:** itself. Extend the existing URL-persisted view switch.

View state (lines 60-72):
```typescript
const rawView = searchParams.get("view");
const view: View = isView(rawView) ? rawView : "grid";   // -> default "crate"; add "crate" to View/isView
function setView(v: View) {
  const params = new URLSearchParams(searchParams.toString());
  params.set("view", v);
  router.replace(`/sessions?${params.toString()}`, { scroll: false });
}
```
Render branches (lines 179-190): `view === "grid" ? ... : view === "timeline" ? <SessionTimeline/> : <table>`. Add a `view === "crate"` branch that renders `<CrateView onFallback={() => setView("grid")}/>`. Keep client-side search, sort and filter as they are.

### `components/crate/CrateView.tsx` and `crate-scene.ts` (WebGL, lazy)
**Analog:** none in the app. Port from sketch `.claude/skills/sketch-findings-warwick-massive-tunage/sources/003-crate-dig/index.html`: scene setup, `touch-action:none` at about line 40, `setPixelRatio(Math.min(devicePixelRatio,2))` at about line 408. Also port `references/crate-browsing-3d.md`. Follow RESEARCH Pattern 5:
- `import("./crate-scene")` inside a `useEffect`, with a `disposed` flag.
- Teardown: `setAnimationLoop(null)`, dispose resources, `renderer.dispose()`, `forceContextLoss()`.
- A try/catch falling back to the grid.
- A `{passive:false}` wheel listener.
- A `ResizeObserver`.
Only `crate-scene.ts` imports `three`, with named imports (pin 0.187.0 per D-20). Adapt any 0.180 to 0.187 API drift.

### `components/sleeve/SleeveCanvas.tsx`, `lib/sleeve-layout.ts`, `lib/sleeve-cache.ts`
**Analog:** sketch `sources/themes/mosaic.js` (mosaic draw, `fit()`), `themes/wmt-artwork.js`, `references/sleeves-and-artwork.md`.
- `fit()` returns null for over-long titles. Guard it, and honour `\n` forced breaks (RESEARCH Pitfall 7).
- Compute the font family from the CSS variable (RESEARCH `sleeveFontsReady`).
- The `<canvas>` is SSR-rendered with a fixed aspect ratio, and painting happens in an effect.
- Images use `crossOrigin="anonymous"` set before `src`, with a concurrency cap of 6-8.

### `components/shelf/ShelfView.tsx` and restyled `SessionCard.tsx`
**Analog:** the grid branch in `ArchiveClient.tsx` (lines 179-184, `grid ... SessionCard`) and `components/SessionCard.tsx`. Render a prerenderable `<Link>` list, with `SleeveCanvas` painting after hydration.

### `app/sessions/page.tsx` and `app/sessions/[sessionNumber]/page.tsx` (RSC)
**Analog:** `app/sessions/[sessionNumber]/page.tsx`

Imports (lines 1-19) are the RSC idiom: `db`, `schema`, `eq`, `notFound`, `@/lib/...`.
Static publish (lines 26-37):
```typescript
export const dynamicParams = false;
export async function generateStaticParams() {
  const rows = await db.select({ sessionNumber: schema.sessions.sessionNumber }).from(schema.sessions);
  return rows.map((row) => ({ sessionNumber: String(row.sessionNumber) }));
}
```
Add `artworkUrl: schema.tracks.artworkUrl` to the select (line 49 onward). Call `deriveSleeveTitle(theme, n, date)` and `yearColors(year)` server-side. Pass the data to the client `<Deck/>`. Do NOT add `loading.tsx` under this route.

### Deck, `components/deck/*`
**Analog:** sketch `sources/004-session-release/index.html` (`deckSVG()` at about line 348, `roundPrompts()` at about line 245), `references/session-release.md`. Port as JSX and never use `dangerouslySetInnerHTML` (see the `biome-ignore` precedent in `components/ui/chart.tsx` about line 95). Existing link helpers on the current page are `appleLink()` (lines 21-24) and the `repeatKey`/`buildRepeatIndex` repeats usage.

### Gatefold and transition
**Analog:** sketch `sources/006-crate-to-deck/index.html` (`sleeveRect()` at about line 879), `references/crate-to-deck-transition.md`. Config:
`next.config.ts` (current content lines 3-5):
```typescript
const nextConfig: NextConfig = { allowedDevOrigins: ["127.0.0.1"] };
// -> add: experimental: { viewTransition: true },
```
Add `types/react-canary.d.ts` with `/// <reference types="react/canary" />`. Portal the overlay to `document.body`. Read localStorage and `matchMedia` only inside click handlers, in try/catch. Use `ThemeToggle.tsx` lines 13-22 as the idiom for avoiding hydration mismatch (a `mounted` guard).

### Analytics staff wall (`app/analytics/page.tsx`, `components/analytics/*`)
**Analog:** existing `components/analytics/*` (`WrappedCard`, `OverlapHeatmap`, `TasteProfileRadar`) and `lib/wrapped.ts` (lines 1-18, pure functions over `AnalyticsData`), plus sketch `sources/005-analytics/index.html` (WEIGHTS at about line 467, FAMS at about line 395). The wall consumes `getAnalyticsData`, `buildOverlapMatrix`, `divergenceRanking`, `computeWrappedStats` and `buildRepeatIndex`. Staff-card note text must be built by pure, tested functions. Delete the six old components after the wall ships (D-16).

## Shared Patterns

### Admin auth gate
**Source:** `app/api/apple-link-overrides/route.ts` lines 25-33. **Apply to:** `app/api/artwork-backfill/route.ts` (any new admin route). 401 before 403, before the body is read.

### Pure-module and test harness
**Source:** `lib/repeats.test.ts` lines 1-10 and `lib/similarity.ts` header. **Apply to:** every new `lib/*.ts`. Full suite: `for f in lib/*.test.ts; do npx tsx "$f" || exit 1; done`, then `npm run lint && npm run typecheck && npm run build`.

### Client component mount guard
**Source:** `components/ThemeToggle.tsx` lines 13-22. **Apply to:** any client component reading theme, `localStorage` or `matchMedia`.

### Contributor colours
**Source:** `lib/contributor-colors.ts`. **Apply to:** chips, wall, sleeves, deck. Never introduce a second palette.

### Next 16 specifics
- Read `node_modules/next/dist/docs/` (AGENTS.md) before writing Next code.
- Biome (not ESLint) with double quotes. npm, not pnpm.
- No `middleware.ts`.
- Test the view-transition morph with `npm run build && npm start`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `components/crate/crate-scene.ts` | scene | WebGL render loop | No three.js in the repo; port sketch 003 |
| `components/sleeve/SleeveCanvas.tsx`, `lib/sleeve-layout.ts`, `lib/sleeve-cache.ts` | component, utility | Canvas 2D | No canvas code in the repo; port `themes/mosaic.js` |
| `components/gatefold/Gatefold.tsx`, `lib/arrival.ts` | component | event-driven | No portals or view transitions yet; port sketch 006 |
| `components/deck/*` | component | SVG render | Port sketch 004 as JSX |
| `types/react-canary.d.ts` | config | n/a | New one-liner, given in RESEARCH Pitfall 1 |
| `lib/contrast.test.ts` | test | transform | Parses `globals.css`; write a WCAG helper (RESEARCH) |

## Metadata

**Analog search scope:** `app/`, `components/`, `lib/`, `db/`, `scripts/`, root configs, and the sketch skill `sources/`.
**Files scanned:** about 75 tracked files (read in full or in part: 12).
**Pattern extraction date:** 2026-12-08
