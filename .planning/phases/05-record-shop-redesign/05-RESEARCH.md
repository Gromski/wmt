# Phase 5: Record-shop redesign - Research

**Researched:** 2026-12-08
**Domain:** Next 16.2.9 / React 19.2 UI redesign: theme tokens, Canvas-2D mosaic sleeves, three.js crate, SVG turntable, `<ViewTransition>` hand-off, Apple Music artwork capture
**Confidence:** HIGH on repo facts and Next/React/Tailwind/next-font mechanics (read from the installed `node_modules/next/dist/docs` and the repo); MEDIUM on three.js scene specifics (ported from validated sketches, not re-run) and on `ViewTransition` + 3D/overlay interplay (documented semantics, untested in this repo)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Delivery order (Mode: mvp)**
- **D-01:** The first shippable slice is **theme + sleeves**. It covers:
  - the token layer, `next/font` (Archivo, Archivo Narrow, Fraunces, Space Mono) and the printed-panel primitives;
  - the artwork data (D-07);
  - the mosaic sleeves on the existing grid and session pages.

  Everything after this builds on it.
- **D-02:** The order after that is **crate → deck → transition → wall**:
  1. Crate: the three.js crate plus the restyled grid, table and timeline views.
  2. Deck: the turntable session page.
  3. Transition: crate to deck. It needs both ends to exist.
  4. Wall: the `/analytics` staff wall.

  The user chose the crate first, ahead of the deck, to retire the three.js risk early.
- **D-03:** **Replace in place.** Each slice restyles or replaces the live screens directly. There is no feature flag, `?classic` toggle or long-lived preview branch.
- **D-04:** The **3D crate and the gatefold ritual are must-haves**, not stretch goals (roadmap success criteria 3 and 5). The phase isn't complete without both.

**Sleeves & artwork data**
- **D-05:** **No `sleeve_title` column** (supersedes UI-SPEC "Data prerequisites" #2 and the sleeve-title rule). The spine title is always derived from `sessions.theme` by a pure function. There are no hand-written titles and no admin title editing.
- **D-06:** **Derive rule**, a "smart" lead-text extraction:
  - Use the text before the first numbered prompt (`1.`/`1)`). For example, S29 "Complete Nonsense. 1. A band…" gives **"Complete Nonsense"**.
  - If the theme starts straight away with a numbered prompt (e.g. S17, S33), there is no lead text, so fall back to **`WMT nnn` + the date**.
  - Themes with no numbering (e.g. S30 at 231 chars, S7 with `;`-separated prompts) still need shortening to fit the spine's ≤2 fitted lines. Cut at the first sentence or clause boundary (`.` `;` `:`), then at a word boundary with "…". The exact cut points are Claude's discretion.
  - Unit-test the rule against all 33 real themes.
- **D-07:** **Artwork** gets into the DB two ways:
  - The Apple Music import captures `tracks.artwork_url` (the `{w}x{h}` template) in its catalog pass from now on.
  - A **one-off, non-destructive admin backfill** fills `artwork_url` for existing tracks without truncating anything. Phase 2's import is replace-all; the backfill must not be.

  Missing art falls back to the UI-SPEC tile treatments. — **Reversibility:** costly — adding the column is a schema migration.
- **D-08:** Sleeves are **drawn live in the browser on a Canvas 2D, cached** per session, and reused by the grid, the crate textures and the gatefold. There is no build-time pre-render and no server-side canvas dependency.
- **D-09:** **Hotlink the Apple CDN** (`is1-ssl.mzstatic.com`) at the size needed (160 / 80 / 600). Load with `crossOrigin="anonymous"`. Covers aren't copied to our storage.

**Visual calls (resolving the UI-SPEC checker flags)**
- **D-10:** Archivo Narrow labels use **weight 700, as sketched** (supersedes the UI-SPEC typography of Narrow at 400). The type system is now **three weights: 400 / 700 / 900**. Load exactly those through `next/font`.
- **D-11:** **Darken MW and IT in the day theme, everywhere:**
  - MW `#c23a25`;
  - IT `#187559`.

  These replace the sketch values for fills, strips and text alike, so small paper text on these inks meets 4.5:1. Update `lib/contributor-colors.ts` and the token table to match.
- **D-12:** The **night `--destructive` gets its own cooler crimson**, distinct from the night accent and MW's ink. The exact value is Claude's discretion; it must pass 4.5:1 on the night paper.
- **D-13:** **Keep "Spin" and "Latest"** as visible single-word labels. Give them fuller accessible names, e.g. `aria-label="Spin through picks"` and `"Back to latest"`.

**Crate & old views**
- **D-14:** The **3D crate is the default on every device, phones included**. It uses the touch and swipe handling from sketches 002 and 003. If WebGL isn't available, or the context fails, it falls back to the grid automatically.
- **D-15:** `/sessions` keeps **all four views**: crate, grid, table and timeline. The last three are restyled, as the UI-SPEC has it.
- **D-16:** **Retire the old analytics components** into the staff wall:
  - `OverlapHeatmap`, `WrappedCard`, `EraBarChart`, `TopArtistsBarChart`, `WildcardRanking` and `TasteProfileRadar` are replaced.
  - Delete them once the wall ships.
  - The `lib/` stats functions and their tests stay. Head-to-heads, the wildcard bin and the staff cards consume them.
- **D-17:** **three.js comes from npm** (`npm i three`, plus `@types/three`). It loads through a dynamic import only on the crate view (and the transition), so other routes don't pay for it.

### Claude's Discretion
- The exact clause and word cut points in the D-06 derive rule for unnumbered long themes.
- The night destructive colour value (D-12).
- How the canvas sleeve cache is structured (in-memory module cache, `ImageBitmap`, etc.).
- How the backfill is triggered (admin button vs script), as long as it's admin-only and non-destructive.
- Everything already left to the UI-SPEC's "defaults" row that this file doesn't override.

### Deferred Ideas (OUT OF SCOPE)
None. The discussion stayed within the phase scope. (Phase boundary also excludes: no new statistics, no audio playback, no new admin capabilities beyond those listed.)
</user_constraints>

## Project Constraints (from CLAUDE.md)

- **Next.js is not the Next you know** (`AGENTS.md`): read `node_modules/next/dist/docs/` before writing Next code. This research did so for view transitions, lazy loading, prefetching and `next/font`. [VERIFIED: AGENTS.md; docs read this session]
- Package manager is **npm** (CLAUDE.md says pnpm; the lockfile and scripts are npm). Verify commands: `npm run lint` (Biome), `npm run typecheck` (`tsc --noEmit`), `npm run build`. [VERIFIED: package.json scripts]
- Biome (not ESLint/Prettier) for lint + format; double quotes, 2-space indent. [VERIFIED: biome.json]
- `middleware.ts` is deprecated; this repo uses `proxy.ts` (only matches `/dashboard`). Do not add middleware. [VERIFIED: proxy.ts]
- Deploy is Netlify **static prerender from the committed snapshot `data/archive.db`**; no runtime DB in prod. [VERIFIED: netlify.toml, docs/DEPLOY.md]
- No inline audio playback; link out to Apple Music / YouTube only. [CITED: CLAUDE.md "What NOT to Use"; UI-SPEC "No audio, ever"]
- GSD workflow enforcement: repo edits go through GSD commands (planner/executor handle this).
- Project skill `sketch-findings-warwick-massive-tunage` holds the validated CSS/JS patterns; executors port from `references/*.md` and `sources/`.

<phase_requirements>
## Phase Requirements

No requirement IDs are assigned (ROADMAP: "Requirements: TBD"). The source items are the six ROADMAP success criteria plus D-01..D-17.

| ID | Description (ROADMAP § Phase 5) | Research Support |
|----|---------------------------------|------------------|
| SC-1 | Record-shop theme throughout (paper/ink day+night, contributor + year colours, four fonts, square printed panels) | Token mapping, next/font, contrast table, shadcn shape overrides (Standard Stack, Pattern 1, Pitfalls 8-10) |
| SC-2 | Every session has a label-house mosaic sleeve (16 covers, strips, spine, footer) | Artwork capture + backfill, `deriveSleeveTitle` rule with 33-theme fixtures, sleeve cache, font gate (Patterns 2-4) |
| SC-3 | three.js dig through three two-year crates + flat accessible fallback | Lazy three load, disposal, WebGL fallback, crate grouping, touch pitfalls (Pattern 5, Pitfalls 4-7) |
| SC-4 | SL-1210 SVG turntable session page, running order by round, liner notes, mobile bar, no audio | Deck as JSX, non-16-track sessions, round prompts (Pattern 6, Pitfall 12) |
| SC-5 | Crate-to-deck gatefold transition (ritual waits for click; snappy; reduced) | `experimental.viewTransition`, `react/canary` types, share morph, arrival hand-off (Pattern 7, Pitfalls 1-3) |
| SC-6 | Staff-picks analytics wall consuming existing stats | Stats conflict (Open Question 1), genre-family map over canonical genres, radar (Pattern 8) |
</phase_requirements>

## Summary

The phase is mostly front-end work on a stable base, but five facts change how it must be planned. (1) `<ViewTransition>` needs `experimental.viewTransition: true` in `next.config.ts` **and** a type reference (`/// <reference types="react/canary" />`): the installed `@types/react` 19.2.17 does not export `ViewTransition` from the stable entry, and a typecheck of a one-line component fails with `TS2724` without it. (2) The sketch's pair-overlap formula (0.4 genre + 0.3 era + 0.3 artist) is **not** what `lib/similarity.ts` implements (`SIMILARITY_WEIGHTS = { artist: 0.7, genre: 0.3 }`), although the UI-SPEC claims they match; the wall must keep the live formula under D-16 / "no new statistics". (3) The real data is not 16 tracks everywhere: **11 of 33 sessions** have a track count other than 16 (S5 has 4; S15 and S19 have 17), 3 tracks have neither an Apple id nor a YouTube URL, and 9 tracks are YouTube-only. Sleeve, deck and round logic must be written for n != 16, including a "bonus" pick. (4) Production is a **committed SQLite snapshot** (`data/archive.db`), so the artwork column is added with `npm run db:push` (the repo's established precedent) and published by `npm run db:snapshot`; there is no Turso migration to run. (5) `next/font` under Turbopack (Next 16 default) emits unscoped `@font-face` family names (`"Archivo"`), so `document.fonts.load('900 100px "Archivo"')` works, but the robust approach is to read the family from the CSS variable at runtime.

D-06 (sleeve-title derive rule) was run against the 33 real themes in `local.db`; a rule with a 44-char cap, comma/clause cut and trailing-stopword trim produces sensible spines for all 33 (table in Pattern 3). Apple's artwork object is `{url, width, height, bgColor, textColor1..4}` with `{w}x{h}` placeholders [CITED: developer.apple.com/documentation/applemusicapi/artwork]; multi-song catalog lookup allows up to 300 ids per request [CITED: developer.apple.com get-multiple-catalog-songs-by-id]; and `is1-ssl.mzstatic.com` returns `access-control-allow-origin: *` for 80, 160 and 600 px images with and without an `Origin` header [VERIFIED: curl this session], so `crossOrigin="anonymous"` canvas/WebGL use is safe and no `next/image`/CSP change is needed (no CSP is configured; plain `<img>` is recommended).

**Primary recommendation:** Build Slice 1 (tokens + fonts + `artwork_url` + SleeveCanvas) first behind a **[BLOCKING] schema push + Apple artwork probe**, pin `three@0.180.0` (the version the sketches were validated on), keep every new piece of logic as a pure `lib/*.ts` module with an `npx tsx` test (title derive, artwork template, backfill planner, crate grouping, transition mode, family map, contrast), and treat the WebGL canvas, fonts, `ViewTransition` morph and gatefold as manual browser verification.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Session/track/artwork data, repeats index, round prompts, title derive, stats | API/Backend (RSC at build) | Database/Storage | Static prerender computes once from the snapshot; stats stay in `lib/*` (D-16) |
| `artwork_url` capture + backfill | API/Backend (import route + admin route) | Database/Storage | Needs Apple developer token (server-only); local-only admin flow, republished via snapshot |
| Sleeve painting (Canvas 2D), sleeve cache | Browser/Client | — | D-08: live in-browser, needs loaded web fonts and CORS images |
| Crate scene (three.js) | Browser/Client (lazy chunk) | — | WebGL; must never reach SSR or other routes (D-17) |
| Flat shelf / table / timeline fallbacks | Frontend Server (SSR/prerender) | Browser/Client | Markup prerendered (links, text); sleeves paint after hydration |
| Gatefold overlay + arrival hand-off | Browser/Client | — | Needs projected screen rects, portal to `document.body`, `router.push` |
| `<ViewTransition>` morph across routes | Browser/Client (Next router + browser API) | Frontend Server (static route prefetched) | Navigation transition; destination must be prefetched so it doesn't suspend |
| Theme (day/night) | Browser/Client (`next-themes` class) | CDN/Static (CSS tokens) | Existing mechanism; tokens in `globals.css` |
| Opened-sessions memory | Browser/Client (`localStorage`) | — | No per-user server state in a static site; read only in event handlers |
| Admin dashboard restyle | Frontend Server + Client (existing) | — | Token layer only; behaviour unchanged |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| next | 16.2.9 (installed) | App Router, `next/font`, view-transition integration | Already pinned; `experimental.viewTransition` exists in this version [VERIFIED: `node_modules/next/dist/server/config-shared.d.ts:695` `viewTransition?: boolean;`] |
| react / react-dom | 19.2.4 (installed) | UI | `ViewTransition` resolves to Next's vendored canary at runtime; types need `react/canary` (Pitfall 1) |
| three | **0.180.0** (pin exact) | Crate scene | Version the sketches were validated on (`three@0.180.0` import map in sketch 003) [VERIFIED: sketch 003 line 13]; latest on npm is 0.187.0 [VERIFIED: `npm view three version`]. Pin to avoid API drift mid-phase; bump is optional later |
| @types/three | **0.180.0** (devDependency, pin exact) | Types | Matches three; `npm view @types/three@0.180.0` returns 0.180.0 [VERIFIED] |
| tailwindcss | 4.3.0 (installed) | Container queries (`@container`, `@max-[640px]:`, `@min-[...]`) | Built into v4 core [CITED: tailwindcss.com responsive-design docs via Context7] |
| recharts | ^3.8.0 (installed) | Staff-card radar via existing `components/ui/chart.tsx` | UI-SPEC locked |
| drizzle-orm / drizzle-kit | ^0.45.2 / 0.31.10 (installed) | `tracks.artwork_url` column | `db:push` precedent (below) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| shadcn registry adds: `input`, `toggle-group`, `skeleton`, `scroll-area` | via `npx shadcn add` (shadcn ^4.11.0 installed) | View switcher, "Show" person filter, search, loading, scroll regions | UI-SPEC "Likely additions". Do NOT re-run `shadcn init` (overwrites `globals.css`) |
| next-themes | ^0.4.6 (installed) | Day/night via `.dark` | Unchanged |
| jose / zod | installed | Dev token (server) / validating artwork URL + backfill payloads | Reuse |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `three@0.180.0` | `three@0.187.0` (latest) | Newer, but sketches/skill code was validated on 0.180; no feature need. Re-validate shadows/tone-mapping if bumped |
| `next/dynamic({ssr:false})` for the crate | `import("three")` inside the Crate client component's effect | Effect-level import gives one try/catch that also handles chunk-load failure and WebGL failure -> grid fallback with notice. Prefer it |
| `next/image` for covers | plain `<img crossOrigin="anonymous" loading="lazy">` | mzstatic already serves ready-sized images; `next/image` would add `/_next/image` optimisation + `remotePatterns` for no gain, and canvas needs a raw `Image` anyway |
| Admin script for backfill | Admin route + dashboard button | Script needs `.env.local` loading (`dotenv/config` loads `.env` only; the other `scripts/backfill-*.ts` need no Apple creds). Route runs where `APPLE_*` env already works |

**Installation:**
```bash
npm install three@0.180.0 --save-exact
npm install -D @types/three@0.180.0 --save-exact
npx shadcn@latest add toggle-group input skeleton scroll-area
```

**Version verification:** `npm view three version` -> 0.187.0 (modified 2026-10-30); `npm view three@0.180.0 version` -> 0.180.0; `npm view @types/three version` -> 0.187.0; `npm view @types/three@0.180.0 version` -> 0.180.0. `three` has `sideEffects: './src/nodes/**/*'` [VERIFIED: `npm view three@0.180.0 sideEffects`], so named imports tree-shake. `@types/three` pulls several `@types/*`, `fflate`, `meshoptimizer`, `@tweenjs/tween.js`, `@dimforge/rapier3d-compat` as its own dependencies (dev-only; `skipLibCheck: true` is already set) [VERIFIED: `npm view @types/three@0.180.0 dependencies`].

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| three | npm | 14 yrs (created 2012-12-07) | ~42M/wk | github.com/mrdoob/three.js | OK | Approved (`postinstall`: none) |
| @types/three | npm | DefinitelyTyped | ~27M/wk | github.com/DefinitelyTyped/DefinitelyTyped | OK | Approved (`postinstall`: none) |

Source: `gsd-tools query package-legitimacy check --ecosystem npm three @types/three` returned `OK` for both, `postinstall: null`, `deprecated: false` [VERIFIED: seam run this session]. Both packages were also named in the locked CONTEXT/UI-SPEC (D-17), not discovered by search.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none
No fonts or other packages are installed (`next/font/google` is built in).

## Architecture Patterns

### System Architecture Diagram

```
 BUILD / ADMIN (local)                                   BROWSER (public, static site)
 ---------------------                                   -----------------------------
 Apple Music API --(include=catalog; dev token)--> /api/import (SSE, replace-all)
        |   captures attributes.artwork.url ------> tracks.artwork_url  (plan.tracks[].artworkUrl)
        |   top-up pass for ids still null  (same fetchCatalogSongs)           |
 Admin button --> /api/artwork-backfill (admin only, dev token only) ---------+  UPDATE ... WHERE artwork_url IS NULL
                                                                               v
                                  local.db --(npm run db:snapshot)--> data/archive.db (committed)
                                                                               |
 next build (prerender) <------------------------------------------------------+
   RSC pages: /sessions, /sessions/[n], /analytics  -> HTML + RSC payload
        |  derive title, repeats, round prompts, stats, year colours (throws if year colour missing)
        v
 +-------------------------------------------------------------------------------------------+
 | /sessions  (ArchiveClient)                                                                |
 |   view=crate (default) --import("three") in effect--> Crate scene --textures--> SleeveCache|
 |       | fails (no WebGL / context lost / chunk) --> view=grid + notice                    |
 |   view=grid -> ShelfView -> SleeveCanvas x33 --paint--> SleeveCache <-- images (mzstatic, |
 |   view=table / timeline (restyled)                        crossOrigin=anonymous, queued)  |
 |   select record -> pull-up -> tracklist panel -> "Open this record"                       |
 |        |                                                                                   |
 |        v   chooseMode(): reduced | ritual (first open) | snappy (localStorage)            |
 |   Gatefold overlay (portal -> document.body)                                              |
 |     ritual: project sleeve rect -> DOM sleeve -> gatefold opens -> WAIT FOR CLICK ->       |
 |     record rises -> router.prefetch(/sessions/n) already done -> router.push in transition|
 |        |  <ViewTransition name="disc-n" share="disc-fly"> (old tree: overlay disc)        |
 |        v                                                                                   |
 | /sessions/[n]  (Deck client)  <ViewTransition name="disc-n"> HTML disc over platter       |
 |   onShare cleanup (transition finished) -> land -> arm cue -> reveal now-playing + order   |
 +-------------------------------------------------------------------------------------------+
 /analytics: RSC computes stats (lib/analytics, similarity, wrapped, repeats, families)
             -> StaffCard / TasteRadar (Recharts) / head-to-head / year shelf / trivia
```

### Recommended Project Structure
```
app/
├── layout.tsx                    # next/font x4 on <html>, SiteNav, ThemeProvider
├── globals.css                   # tokens (:root/.dark), @theme inline, ViewTransition CSS, reduced-motion
├── sessions/page.tsx             # RSC: builds SleeveSession[] (title, year colours, artwork)
├── sessions/[sessionNumber]/page.tsx   # RSC -> <Deck/> client; generateStaticParams stays
├── analytics/page.tsx            # RSC -> staff wall
└── api/artwork-backfill/route.ts # admin-only, non-destructive
components/
├── sleeve/SleeveCanvas.tsx       # client; props { session, size }
├── crate/CrateView.tsx           # client; import("three") in effect; owns fallback
├── crate/crate-scene.ts          # the only module that imports "three" (named imports)
├── gatefold/Gatefold.tsx         # client; createPortal(document.body)
├── deck/Deck.tsx, NowPlaying, RunningOrder, LinerNotes, MobileBar   # SVG deck as JSX
├── analytics/*                   # StaffCard, TasteRadar, ... (old six deleted at end of wall slice)
└── shelf/ShelfView.tsx           # server-renderable link list; canvases enhance on hydrate
lib/
├── sleeve-title.ts (+ .test.ts)  # deriveSleeveTitle(theme, n, date)
├── sleeve-layout.ts              # fit() with injected measure fn; geometry constants (pure, testable)
├── sleeve-cache.ts               # client-only module cache + image loader w/ concurrency cap
├── artwork.ts (+ .test.ts)       # extractArtworkTemplate, artworkUrl(template,size), isAppleArtworkTemplate
├── artwork-backfill.ts (+ .test.ts)  # planBackfill / applyBackfill with injected fetch+db
├── year-colors.ts                # table + yearColors(year) THROWS if missing
├── contributor-colors.ts         # rewritten: CSS-var strings (DOM) + PRINT_INK hex (canvas/three/SVG)
├── crates.ts (+ .test.ts)        # groupIntoCrates(years) pairs from earliest year, newest-first
├── transition-mode.ts (+ .test.ts)  # chooseMode(reducedMotion, opened) + opened-set store (injected storage)
├── round-prompts.ts (+ .test.ts) # port roundPrompts(); rounds = ceil(min(n,16)/4)
├── genre-families.ts (+ .test.ts)# canonical genre -> 8 families; coverage test vs GENRE_MAP
└── arrival.ts                    # in-memory crate->deck hand-off (not storage; see Pattern 7)
types/react-canary.d.ts           # /// <reference types="react/canary" />
```

### Pattern 1: Token layer on top of shadcn variables (D-10/D-11/D-12)
**What:** Override `:root` and `.dark` variables in `app/globals.css`, keep the existing `@theme inline` bridge, add new tokens, and **override radius tokens explicitly**.
**When to use:** Slice 1, first task; everything else reads these.
**Specifics found in the repo:**
- Current `@theme inline` derives radii from `--radius` (`--radius-xl: calc(var(--radius) * 1.4)`) and `components/ui/card.tsx` uses `rounded-xl`; with `--radius: 4px` that yields 5.6px, breaking the "no radius above 4px" rule. Set `--radius-sm: 2px; --radius-md: 4px; --radius-lg: 4px; --radius-xl: 4px; --radius-2xl..4xl: 4px` literally. [VERIFIED: app/globals.css `--radius-xl: calc(var(--radius) * 1.4);` and card.tsx class string]
- Fonts: current `@theme inline` has `--font-sans: var(--font-inter), ...` and `--font-mono: var(--font-geist-mono);` (Geist is never loaded, so mono has been falling back). Replace with `--font-sans/--font-heading/--font-display: var(--font-archivo)...`, `--font-condensed: var(--font-archivo-narrow)...`, `--font-serif: var(--font-fraunces)...`, `--font-mono: var(--font-space-mono)...`. [VERIFIED: app/globals.css lines 8-11]
- shadcn component class strings use `focus-visible:ring-3 focus-visible:ring-ring/50`, `dark:bg-input/30`, `dark:hover:bg-input/50` (button) and `ring-1 ring-foreground/10` (card). With night `--input` = cream, `dark:bg-input/30` renders a cream tint: edit `components/ui/button.tsx`, `card.tsx`, `badge.tsx`, `select.tsx`, `avatar.tsx` (the five files containing `ring-`) rather than relying on variables alone. [VERIFIED: grep counts + button.tsx/card.tsx content]
- Add `@theme inline` entries for new tokens so utilities exist: `--color-shop-accent`, `--color-ink-mw|jg|js|it`, `--color-on-mw|...`, `--color-paper`, `--color-ink`, `--shadow-panel|card|chip|lift` (Tailwind v4 `--shadow-*` namespace generates `shadow-panel`).
- Keep `--contributor-*` aliases pointing at `--ink-*` until consumers migrate (UI-SPEC); consumers today: `ContributorChip` and five analytics components via `CONTRIBUTOR_COLORS` [VERIFIED: grep].
- The paper-grain background rule `html:not(.dark) body {...}` in `globals.css` stays valid over the new `--background` (decorative); keep or drop (discretion).

**Contrast results (computed this session, WCAG 2.x relative luminance) [VERIFIED: node script]:**

| Pair | Ratio | Verdict |
|------|-------|---------|
| D-11 day MW `#c23a25` with paper `#f3ecdf` text | 4.55 | passes 4.5 |
| D-11 day IT `#187559` with paper text | 4.80 | passes |
| Ink `#1c1a16` on MW `#c23a25` | 3.25 | do NOT use ink on day MW |
| Old MW `#d9412b` paper text | 3.77 | why D-11 exists |
| `--shop-accent-text` `#b03020` on bg `#efe7d8` | 5.20 | passes |
| Day `--destructive` `#b3261e` on bg / card | 5.32 / 5.91 | passes |
| Night accent `#ef6a4f` on bg `#1d1814` / card `#2a231d` / kraft `#382e25` | 5.74 / 5.05 / 4.32 | fails on kraft: never place accent text on kraft |
| **D-12 candidate night destructive `#f76a8a`** on bg / card / kraft | **6.19 / 5.44 / 4.66** | passes on all three; cooler hue (~345 deg) than accent (~10 deg) |
| Alternative `#ff7088` | 6.64 / 5.84 / 5.00 | also passes; closer to the accent hue |
| Night ink-on-spot-ink (`--on-*`): JG / IT / JS | 4.68 / 6.96 / 10.16 | passes |

**Recommendation (D-12):** `--destructive` night = `#f76a8a`. (D-11 side effect: with MW now `#c23a25` in day and the accent still `#d9412b`, MW and the accent are no longer identical in day, which also relaxes the UI-SPEC "accent = MW vermilion" flag. Night MW stays `#ef6a4f` = night accent.)

**Residual contrast gap not covered by D-11:** the year chips. Paper text on 2022 `#d9412b` is 3.77:1 and on 2023 `#1d8466` is 3.93:1 [VERIFIED: computed], at 12px. Recommendation (needs a user nod, see Open Question 4): give 2022/2023 the same darkened hexes as D-11 (`#c23a25`, `#187559` give 4.55 / 4.80).

### Pattern 2: next/font with a canvas-safe family lookup (Q4)
**What:** Four `next/font/google` instances; variables on `<html>`; canvas reads the family from the CSS variable.
**Verified font metadata (installed Next):** Archivo is variable (`wght` 100-900, plus `wdth`) so `weight` is omitted and one file serves 400/700/900; Archivo Narrow is variable `wght` 400-700 (700 is available, consistent with D-10; the UI-SPEC claim "no 800/900" was about Narrow's ceiling, 700 itself exists); Fraunces is variable with `SOFT/WONK/opsz/wght` axes (only `wght` is included by default) and has `normal` + `italic`; Space Mono is **not** variable (weights `400`,`700`) so `weight: "400"` is required. [VERIFIED: `node_modules/next/dist/compiled/@next/font/dist/google/font-data.json`; docs: `font.md` "If loading a variable font, you don't need to specify the font weight"]
**Family names:** Under Turbopack the emitted CSS is `@font-face { font-family: Inter; ... }` and `.variable { --font-inter: "Inter", "Inter Fallback"; }` (unscoped). [VERIFIED: `.next/dev/static/chunks/[root-of-the-server]__0e094ho._.css` lines 3-5, 66-80 for the existing Inter font] The older webpack loader hashes family names ("turning it unguessable", `next-font-loader/index.js:105`), so do not hard-code the string `Archivo` in canvas code: read it.
```tsx
// app/layout.tsx (sketch)
import { Archivo, Archivo_Narrow, Fraunces, Space_Mono } from "next/font/google";
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });
const narrow = Archivo_Narrow({ subsets: ["latin"], variable: "--font-archivo-narrow", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-fraunces", display: "swap" });
const mono = Space_Mono({ subsets: ["latin"], weight: "400", variable: "--font-space-mono", display: "swap" });
// <html className={`${archivo.variable} ${narrow.variable} ${fraunces.variable} ${mono.variable}`} ...>
```
```ts
// lib/sleeve-fonts.ts (client): font-ready gate that survives hashed or plain family names
const first = (cssVar: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(cssVar).split(",")[0].trim();
export async function sleeveFontsReady() {
  const [a, n, m] = ["--font-archivo", "--font-archivo-narrow", "--font-space-mono"].map(first);
  await Promise.all([
    document.fonts.load(`900 100px ${a}`, "WMT 0123456789"),
    document.fonts.load(`700 10px ${n}`, "WARWICK MASSIVE TUNAGE"),
    document.fonts.load(`400 10px ${m}`, "WMT 0123456789 JANFEB"),
  ]);
  await document.fonts.ready;
}
// ctx font string must use the same family token: `900 ${size}px ${a}, sans-serif`
```
**Notes:** `document.fonts.load` triggers the download even if no DOM text uses the font yet (needed because only canvas uses Archivo Narrow on some pages). `ctx.letterSpacing` is Baseline 2025 [CITED: developer.mozilla.org CanvasRenderingContext2D/letterSpacing]; feature-detect `"letterSpacing" in ctx` and fall back to per-character drawing for the Narrow 2px tracking.

### Pattern 3: D-06 `deriveSleeveTitle` (Q7) - run against all 33 real themes
**Rule (proposed, discretion area):**
1. Collapse whitespace. Find the first numbered-prompt marker `/(?:^|\s)1[.)]\s/` (same regex the sketch's `roundPrompts()` uses [VERIFIED: sources/004-session-release/index.html:245]).
2. Marker found: lead = text before it with trailing `. : ; , - – —` stripped. Empty lead -> fallback title = `WMT nnn` and, when the session has a date, a hard second line `MMM YYYY` (return `"WMT 017\nMAR 2024"`; the spine fitter must honour `\n` as a forced break so `wrapWords` doesn't split `WMT 017 MAR` / `2024`).
3. No marker: if the whole theme <= 44 chars use it (minus trailing `.`). Otherwise cut at the first clause boundary outside parentheses: `. ; : ,` followed by a space, or a spaced dash ` - `, provided the head is >= 12 chars (>= 8 for the dash). Then trim trailing stopwords (`a an the of in on for to and or with by whom who that is at from`, keep >= 2 words). If still > 44, cut at the last word boundary <= 44 and append `…`.
4. Hard guarantee: output <= 45 chars (44 + `…`), so a 2-line fit exists (Pitfall 11).

**Results on the 33 real themes (computed this session from `local.db`) [VERIFIED]:**

| S | Kind | Expected title | S | Kind | Expected title |
|---|------|----------------|---|------|----------------|
| 1 | clause | `Something old (childhood)` | 18 | fallback | `WMT 018` (+ date) |
| 2 | whole | `4 tracks from the 4 most memorable holidays` | 19 | whole | `Hat, top half, bottom half, feet` |
| 3 | clause | `A song about being in love` | 20 | clause | `Two ingredients` |
| 4 | clause (dash) | `Oscars Month` | 21 | whole | `Drugs` |
| 5 | whole | `Four continents, four tracks` | 22 | whole | `3 ways to die and 1 way to be reborn` |
| 6 | clause | `White horseman` | 23 | words | `Three tracks with different lengths of time…` |
| 7 | clause | `Track by somone you've met` (typo is in the data) | 24 | whole | `Gods and monster` |
| 8 | clause | `One track for a vocal` | 25 | whole | `Rainbow, 4 colours` |
| 9 | clause | `Four tracks that remind you of Christmas` | 26 | lead | `Sex` |
| 10 | clause | `Four amazing tracks featuring a killer solo…` | 27 | fallback | `WMT 027` (+ date) |
| 11 | fallback | `WMT 011` (+ date) | 28 | whole | `One hit wonders from four decades` |
| 12 | clause | `Soul from the 60s` | 29 | lead | `Complete Nonsense` |
| 13 | whole | `Pick your own theme` | 30 | clause | `4 tracks from musicians or bands` |
| 14 | clause | `4 tracks about real events or real people…` | 31 | whole | `Four card suits` |
| 15 | whole | `Family` | 32 | whole | `North, East, South, West` |
| 16 | clause | `Most played song of '22` | 33 | fallback | `WMT 033` (+ date) |
| 17 | fallback | `WMT 017` (+ date) | | | |

Fixtures to lock: S29 -> `Complete Nonsense` (named in CONTEXT), S17/S11/S33/S18/S27 -> fallback (start with a numbered prompt), S26 -> `Sex` (short lead is valid; spine will render large), S30 (231 chars) -> `4 tracks from musicians or bands`, S4 -> `Oscars Month`. All 33 dates are present (`select count(*) ... date is not null` = 33), so the fallback second line always exists today; keep the no-date branch for a newly imported, not-yet-dated session. The reference implementation used to generate the table is in Code Examples.

### Pattern 4: SleeveCanvas, cache and image loading (D-08, D-09)
- **Cache (discretion):** two module-level `Map`s in a client-only `lib/sleeve-cache.ts`: `images: Map<url, HTMLImageElement | "failed">` and `sleeves: Map<sessionNumber, HTMLCanvasElement>` (512x512). Display canvases `drawImage` the cached sleeve; three.js builds `new CanvasTexture(cachedCanvas)` (shared pixels; three uploads a copy, so sharing is safe). Subscribers (`Set<() => void>`) repaint a sleeve when one of its images resolves, then call `texture.needsUpdate = true`.
- **Load control:** ~484 distinct Apple ids across 501 tracks [VERIFIED: sqlite], so ~484 images at 160px. Do not fire all at once on mount: cap concurrency (6-8), paint grid sleeves on intersection, and for the crate prioritise the active crate then neighbours. Cache by URL (repeats across sessions dedupe).
- **CORS:** every `Image` that feeds a canvas/texture sets `crossOrigin = "anonymous"` *before* `src`. mzstatic answers `access-control-allow-origin: *` with and without an Origin header and has no `Vary: Origin` [VERIFIED: curl on 80x80, 160x160, 600x600 URLs this session], which removes the classic "cached non-CORS response taints the canvas" problem; still set `crossOrigin="anonymous"` on the tracklist/running-order `<img>`s so the same cache entries are CORS-clean.
- **Failure:** `onerror` -> mark URL failed, draw the picker-colour tile with the position label (no broken-image icon).
- **Paint order:** wait for `sleeveFontsReady()`, then paint; picker-colour tiles first, repaint per resolved image.
- **SSR:** the component renders a sized `<canvas>` (`aspect-ratio: 1`, `role="img"`, `aria-label="Sleeve for WMT {nnn}: {title}"`) so there is no layout shift; painting happens in an effect only.
- **Data volume in the RSC payload:** ~500 artwork templates at ~125 chars is ~60 KB before gzip; acceptable. (Optional: send only the path after the host and rebuild.)

### Pattern 5: Crate lifecycle, fallback and grouping (Q2, D-14, D-17)
```ts
// components/crate/CrateView.tsx (client) - shape, not final code
useEffect(() => {
  let disposed = false;
  let teardown: (() => void) | undefined;
  (async () => {
    try {
      const [{ createCrateScene }] = await Promise.all([import("./crate-scene")]); // crate-scene imports "three" (named)
      if (disposed) return;
      teardown = createCrateScene({ canvas, crates, sessionsTextures, onFail: () => onFallback("webgl") });
    } catch {
      if (!disposed) onFallback("chunk");        // chunk-load error or `new WebGLRenderer` throw
    }
  })();
  return () => { disposed = true; teardown?.(); };   // StrictMode mounts twice in dev: must be idempotent
}, []);
```
In `crate-scene.ts`: wrap `new WebGLRenderer({ canvas, antialias: true, alpha: true })` in try/catch (it throws when WebGL is unavailable); `canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); onFail(); })`; `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` (as sketch 003 line 408); drive size with a `ResizeObserver` on the container, not `window.resize`; `renderer.setAnimationLoop(fn)` and on teardown `setAnimationLoop(null)`, dispose every geometry/material/texture, `renderer.dispose()` then `renderer.forceContextLoss()` so React StrictMode double-mounts and route changes do not leak contexts. [CITED: three.js docs via Context7: `dispose()` frees GPU resources and stops its loop; `forceContextLoss()` uses `WEBGL_lose_context`; Texture/Geometry/Material `.dispose()`]
`wheel` handling: attach with `addEventListener("wheel", h, { passive: false })` (React `onWheel` is passive, `preventDefault` would be ignored). Pointer: `touch-action: none` on the canvas (sketch 003 line 40) plus pointer capture.
**Crate grouping (pure, testable):** `groupIntoCrates(years)`: crate index = `floor((year - minYear) / 2)`; within a crate newest year first, within a year newest session first; crates left-to-right oldest to newest; open on the newest session behind its divider. Real data: 2021(9) 2022(5) 2023(6) 2024(5) 2025(4) 2026(4) -> crates of 14 / 11 / 8 sessions [VERIFIED: sqlite year counts]. A first 2027 session creates a 4th crate (labelled `2027`) and needs a 2027 year colour (below).

### Pattern 6: Deck as JSX, HTML disc for the shared element (Q1, SC-4)
- Port `deckSVG()` (`sources/004-session-release/index.html:~348` / 006:348) as JSX components, **not** as a string injected with `dangerouslySetInnerHTML` (Biome flags that rule; see `components/ui/chart.tsx`'s `biome-ignore`; session title/artist text must stay React-escaped).
- **Shared-element host must be an HTML element.** CSS `view-transition-name` snapshots elements with a CSS box; an SVG `<g>` inside the deck is not a safe host. [ASSUMED: browser behaviour for inner SVG elements, see A3] The sketch's flight object is already an HTML `.fx-disc` ("Disc: same object in the pocket, in flight and (until it lands) over the platter" [VERIFIED: crate-to-deck-transition.md CSS block]). So on the session route render an HTML disc over the platter, wrapped in `<ViewTransition name={`disc-${n}`}>`, inside the same `rotateX` perspective wrapper as the SVG so they tilt together; once landed, hide it and show the SVG `.rec`. Position by percentages of the 750x560 viewBox: platter centre (314,270), record r=199 [VERIFIED: session-release.md], i.e. left 15.33%, top 12.68%, width 53.07%.
- **Non-16-track data (planner must schedule):** 11 of 33 sessions are not 16 tracks: S5=4, S9=15, S10=15, S15=17, S19=17, S21=15, S22=15, S25=12, S26=15, S28=12, S32=12 [VERIFIED: sqlite `session_tracks` group-by]. Consequences: (a) the sketch's `rounds = ceil(tracks.length / 4)` gives 5 rounds for the 17-track sessions and so suppresses per-round prompts; compute rounds from `min(n, 16)` and show tracks 17+ as a trailing `BONUS` group (position label `E1`, not `A1-D4` overflow) - [ASSUMED: label choice, needs a one-line user/planner call]; (b) the mosaic draws the first 16 only; (c) S5 leaves 12 empty tiles, so the `{n} TRACKS` stamp (already decided in UI-SPEC) is mandatory, not optional; (d) arm formula uses actual `n`: `armDeg = 31 + (i / (n - 1)) * 20` divides by zero for n=1, guard it. Also 3 tracks have neither `apple_id` nor `youtube_url` (S6 pos 4 "Cholera", S11 pos 9 "Весна", S15 pos 12 "Under the Boardwalk") [VERIFIED: sqlite]: no Listen link, tile = picker colour + position label.

### Pattern 7: Crate-to-deck transition (Q1, SC-5)
**Enablement (verified, Next 16.2.9):**
```ts
// next.config.ts  [CITED: node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/viewTransition.md]
import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: { viewTransition: true },
};
export default nextConfig;
```
```ts
// types/react-canary.d.ts  [VERIFIED: without this `import { ViewTransition } from "react"` fails with TS2724; with it, tsc passes]
/// <reference types="react/canary" />
```
**How the pair forms [CITED: react.dev ViewTransition reference via Context7; Next guide view-transitions.md]:** route navigations are Transitions, so `<ViewTransition>` activates automatically with the flag. A named `ViewTransition` inside the *deleted* subtree and one with the same `name` inside the *inserted* subtree animate as a `share`; `share` beats enter/exit. "If a Transition first unmounts one side and then shows a `<Suspense>` fallback before the new name mounts, no shared element transition happens." Therefore: do NOT add a `loading.tsx` to `app/sessions/[sessionNumber]/` (it would be a Suspense boundary showing a fallback) and ensure the route is prefetched.
**Prefetch [CITED: prefetching.md]:** static routes are prefetched "full route"; automatic prefetch runs **only in production**; call `router.prefetch(`/sessions/${n}`)` when a record is selected. `/sessions/[sessionNumber]` is fully static (`generateStaticParams`, `dynamicParams = false` [VERIFIED: file]) so the pair can form. Consequence: **test the morph with `npm run build && npm start`, not `next dev`** (no auto-prefetch in dev).
**WebGL -> DOM hand-off:** project the selected mesh corners with `localToWorld` + `project(camera)` to a screen rect (`sleeveRect()` in sketch 006 line 879), mount the DOM gatefold at that rect and hide the mesh in the same frame. The gatefold overlay is portalled to `document.body` (UI-SPEC fixed-position caveat; an ancestor with `container-type: inline-size` becomes the containing block for `position: fixed`).
**Making the flight the morph:** ritual = (gatefold waits for click) -> record rises from the pocket via WAAPI in the overlay (550ms) -> `router.push` inside the transition -> the browser morph from overlay-disc rect to deck-disc rect **is** the 700ms flight. Customise via the view-transition class: `<ViewTransition name={`disc-${n}`} share="disc-fly">` on both sides plus `::view-transition-group(.disc-fly) { animation-duration: 700ms; animation-timing-function: cubic-bezier(.45,.05,.25,1); }` and a keyframed `::view-transition-image-pair(.disc-fly)` carrying the arc (-46px lift, scale 1.05 at mid, rotate 150deg -> 300deg). This mirrors the guide's `via-blur` keyframes on `::view-transition-image-pair(.morph)`. [CITED: Next guide "Customizing the morph animation"; arc feasibility ASSUMED, see A4]
**Landing hook:** `onShare={(instance) => { ...; return () => startArrival(); }}` - "Each event should return a cleanup function. The cleanup function is called when the View Transition finishes" [CITED: react.dev]. Then arm cue (1100ms) -> reveal now-playing / running order staggered. Never reveal the order before landing.
**Hand-off state:** the destination tree is client-rendered on soft navigation (no hydration), so it may read an in-memory module singleton (`lib/arrival.ts`: `setArrival({ n })`, `consumeArrival()`) during render to decide whether to render the HTML disc and hide the SVG record. Do not use `localStorage`/`sessionStorage` for this: on a direct page load the same render-time read would differ between prerender and hydration (mismatch). Direct loads (no arrival) render the record seated.
**Mode selection (pure):** `chooseMode({ reducedMotion, opened })`: reduced -> `"reduced"` always; first open -> `"ritual"`; else `"snappy"`. Read `matchMedia("(prefers-reduced-motion: reduce)")` and `localStorage["wmt:opened-sessions"]` **inside the click handler**, wrapped in try/catch (localStorage can throw), never during render. Timings: ritual 650/900/inf/550/700/1100 ms; snappy = x0.6 (~1.2s to needle down); reduced = 200ms cross-fade [CITED: UI-SPEC + crate-to-deck-transition.md].
**Fallbacks:** if `!("startViewTransition" in document)` or the destination was not prefetched, skip the morph and run Snappy-without-pairing; never block on it (UI-SPEC row "transition prefetch miss"). Add the Next-guide reduced-motion block (`::view-transition-old(*), ::view-transition-new(*), ::view-transition-group(*) { animation-duration: 0s !important; animation-delay: 0s !important; }` under `prefers-reduced-motion: reduce`). Give the site header `style={{ viewTransitionName: "site-header" }}` with the guide's suppression CSS so the sticky nav does not cross-fade.

### Pattern 8: Staff wall data (Q8, SC-6) - see Open Question 1 for the formula conflict
- Wall consumes `getAnalyticsData()`, `buildOverlapMatrix`, `divergenceRanking`, `computeWrappedStats`, `buildRepeatIndex` unchanged (D-16). Live pair overlap is `0.7 * cos(artist) + 0.3 * cos(genre)`; live wildcard is `1 - cos(profile, centroid)` with `PROFILE_WEIGHTS = { genre: 0.5, era: 0.5 }`, which **does** match the sketch.
- **Genre families must be keyed on the app's canonical genres, not the sketch's raw tags.** The sketch's `FAMS` map lists lowercase raw Last.fm tags (`deep house`, `heavy metal`, ...), but the app resolves tags through `GENRE_MAP`/`APPLE_GENRE_MAP` to 35 canonical names. [VERIFIED: sources/005-analytics/index.html:395-405; lib/genre-whitelist.ts] Proposed map (all 35 canonical values covered; `Classical` and the `"Unspecified"` bucket -> Other):
  - **Soul & funk:** Soul, Funk, Disco, R&B, Afrobeat
  - **Rock:** Rock, Alternative, Indie, Post-Punk, Punk, Metal, Psychedelic
  - **Electronic:** Electronic, House, Techno, Dance, Drum & Bass, Dubstep, Trip-Hop, Ambient, Chillout, Experimental
  - **Hip-hop:** Hip-Hop; **Jazz:** Jazz
  - **Pop & new wave:** Pop, New Wave, Synth-Pop
  - **Folk & blues:** Folk, Singer-Songwriter, Blues, Country
  - **Reggae & world:** Reggae, World, Latin
  - **Other:** Classical, Unspecified
  A coverage test must assert every distinct value of `GENRE_MAP` and `APPLE_GENRE_MAP` appears in the map (adding a genre later fails loudly).
- Radar: Recharts `RadarChart` in `ChartContainer`, axis value = family share / max share across all four people (shared scale), two series (shop average dashed, person filled `--c` at .28). Use `fill="var(--ink-xx)"` strings (CSS vars resolve in SVG presentation attributes in modern browsers [ASSUMED], or read `getComputedStyle` in the client component). The wall's genre/decade/artist component bars may use `cosineSimilarity` from `lib/similarity.ts` for display; the headline `%` must come from `buildOverlapMatrix`.
- Staff-card note text is fully templated from computed facts (UI-SPEC user decision) - build as pure functions with tests.

### Anti-Patterns to Avoid
- **`drizzle-kit generate` for the column:** `drizzle/` holds one migration (`0000_slippery_albert_cleary`) that creates only the 4 Better Auth tables; app tables were created by `drizzle-kit push` [VERIFIED: grep `CREATE TABLE` in the migration = account, session, user, verification; `local.db` has all 10 tables]. `generate` would emit `CREATE TABLE` for tables that already exist.
- **Calling `new CanvasTexture` on SVG-as-`<img>`:** web fonts silently fall back (sketch finding).
- **`position: fixed` overlay inside an `@container` root:** use a portal to `document.body`.
- **A `loading.tsx` on the session route** (breaks the shared-element pair).
- **Reading `localStorage` / `matchMedia` during render:** hydration mismatch on prerendered pages.
- **Importing `three` anywhere but `crate-scene.ts`** (and the gatefold if it needs it): keeps the chunk off other routes.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Cross-route shared-element morph | Manual FLIP across navigation / FLIP lib | React `<ViewTransition name>` + Next `experimental.viewTransition` | Documented pairing across unmount/mount; handles prefetch/Suspense semantics |
| Font loading + metrics | `@import` Google CSS, manual `@font-face` | `next/font/google` | Self-hosts, size-adjust fallbacks; sketch's `@import` is explicitly not used |
| Container-query layout | `@media` or JS width checks | Tailwind v4 `@container` / `@max-[640px]:` / `@min-[...]:` | Built in [CITED: tailwindcss docs]. Note `@max-*` is exclusive (`width < X`), so use `@max-[641px]` to mean "<= 640" |
| Radar chart | Hand-drawn SVG polygons | Recharts `RadarChart` via `ChartContainer` (UI-SPEC) | Already installed; two-series + shared max scale is enough |
| View switcher / filter chips / scroll region | Custom toggle/radio | shadcn `toggle-group`, `scroll-area`, `input`, `skeleton` | Radix a11y built in |
| WebGL disposal | Ad-hoc | `geometry/material/texture.dispose()`, `renderer.dispose()`, `forceContextLoss()` | Documented API; prevents context leaks under StrictMode |
| Apple JWT | Hand-signed token | existing `lib/apple-dev-token.ts` | Already works with `jose` |
| Contrast maths | Eyeballed colours | A 15-line WCAG ratio helper in a `.test.ts` reading token hexes | Locks D-11/D-12 against drift |
| Genre cleaning / tag resolution | A second genre pipeline | `lib/genre-whitelist.ts` `resolveGenre` + new family map on its outputs | One source of truth; sketch's raw-tag `FAMS` does not fit the canonical set |
| Repeat detection | New normaliser | `lib/repeats.ts` (`repeatKey`, `buildRepeatIndex`) | Existing, tested. Note: it lowercases/trims only, while the sketch also strips accents and `(...)`/`[...]`; if the deck needs the sketch's stricter match, extend `repeatKey` WITH tests rather than forking |

**Key insight:** every piece of non-visual logic in this phase (title derive, artwork template, backfill planning, crate grouping, mode choice, family map, round prompts, contrast) is small and pure; making each a `lib/*.ts` module with an `npx tsx` test is what keeps the browser-only parts (WebGL, fonts, morph) the only things needing manual verification.

## Runtime State Inventory

Not a rename/refactor phase, but it adds a column and renames design tokens, so the five categories were checked:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `tracks` has 501 rows, 489 with `apple_id` (484 distinct), 9 with `youtube_url`, 3 with neither [VERIFIED: sqlite]. New `artwork_url` column is NULL for all until populated | Schema push (code edit + non-destructive migration), then backfill (data migration), then `db:snapshot` |
| Live service config | None - no external service stores these strings (static Netlify site, no CMS) | None - verified by docs/DEPLOY.md |
| OS-registered state | None | None |
| Secrets / env vars | `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` already used by `generateAppleDeveloperToken` [VERIFIED: lib/apple-dev-token.ts]; the backfill reuses them, adds no new secret | None |
| Build artifacts | `data/archive.db` (committed snapshot) carries the old `tracks` schema until re-snapshotted; Netlify builds from it (`DATABASE_URL = "file:data/archive.db"`) [VERIFIED: netlify.toml] | Re-run `npm run db:snapshot` and commit after push + backfill. A snapshot without the column makes the Drizzle `artworkUrl` select fail at build, so the refreshed snapshot must land in the same commit as the query change |

## Common Pitfalls

### Pitfall 1: `ViewTransition` is not in the stable React types
**What goes wrong:** `import { ViewTransition } from "react"` fails `npm run typecheck` with `TS2724: '"react"' has no exported member named 'ViewTransition'` [VERIFIED: reproduced this session with @types/react 19.2.17].
**Why:** the types live in `@types/react/canary.d.ts`; Next bundles canary React at runtime but the type package defaults to stable.
**How to avoid:** add `types/react-canary.d.ts` containing `/// <reference types="react/canary" />` (verified to fix it); `tsconfig` already includes `**/*.ts`.
**Warning signs:** typecheck error on first `ViewTransition` import; works at runtime in dev but fails in CI/build typecheck.

### Pitfall 2: Morph does not pair in `next dev`
**What goes wrong:** the disc cross-fades instead of flying.
**Why:** automatic prefetch is production-only [CITED: prefetching.md line 57]; an un-prefetched destination can suspend, and a Suspense fallback between unmount and mount cancels the share.
**How to avoid:** call `router.prefetch` on selection; verify with `npm run build && npm start`; no `loading.tsx` under the session route; keep fallback = Snappy.
**Warning signs:** works in prod build but not dev (expected), or neither (check duplicate names, below).

### Pitfall 3: Duplicate or hidden `view-transition-name`
**What goes wrong:** transition skipped or wrong element morphs.
**Why:** names must be unique among rendered elements during a transition; `display: none` elements do not participate [CITED: MDN View Transition API / spec, via WebFetch summary; ASSUMED detail, see A3].
**How to avoid:** exactly one `disc-{n}` per tree; do not name the grid/crate sleeves; no SVG `<g>` host; keep the named disc visible (not `opacity: 0`/`display: none`) at the commit.

### Pitfall 4: three.js + StrictMode + route changes leak WebGL contexts
**What goes wrong:** "Too many active WebGL contexts" after a few navigations; blank crate.
**Why:** dev StrictMode mounts effects twice; async `import()` can resolve after unmount.
**How to avoid:** `disposed` flag, teardown order (`setAnimationLoop(null)`, dispose resources, `renderer.dispose()`, `forceContextLoss()`), single renderer per mount.

### Pitfall 5: Phone scroll trap (D-14 vs `touch-action: none`)
**What goes wrong:** with the crate default on phones and `touch-action: none` on a tall canvas (sketch 003 uses `height: 72vh`), a finger on the canvas can never scroll the page; the user can get stuck above the controls.
**How to avoid:** keep the canvas shorter than the viewport on phones so non-canvas page area remains scrollable; provide the on-screen arrow buttons, year chips and a visible `Switch to grid` control (view toggle stays above the canvas); do not hijack `wheel` outside the canvas. Verify at 375px.

### Pitfall 6: `wheel` and passive listeners
**What goes wrong:** crate scroll also scrolls the page, or `preventDefault` warnings.
**How to avoid:** native `addEventListener("wheel", h, { passive: false })` in the effect; React `onWheel` cannot preventDefault.

### Pitfall 7: Sleeve text measured before fonts are ready / `fit()` returns null
**What goes wrong:** spine in a fallback font, or a crash.
**Why:** sketch `fit()` loops wrap budgets 4-30 and returns `null` when no budget gives <= `maxLines` (2); a long single word or a title >~60 chars gives `best === null` and `best.lines` throws [VERIFIED: sources/themes/mosaic.js `fit()`: `let best = null; for (budget = 4..30) { ... if (lines.length > maxLines) continue; ... }  return best;`].
**How to avoid:** `deriveSleeveTitle` hard cap (45 chars), guard `null` with a shrink-to-floor / truncate branch in `sleeve-layout.ts`, honour `\n` forced breaks, and gate paint on `sleeveFontsReady()`.

### Pitfall 8: `container-type` ancestors and `position: fixed`/`sticky`
**What goes wrong:** the gatefold overlay is positioned relative to the page container instead of the viewport.
**Why:** `container-type: inline-size` applies layout containment, making the element the containing block for fixed descendants.
**How to avoid:** portal the overlay to `document.body`; Radix/Sonner portals are already outside; the sticky mobile bar uses `position: sticky` within the container (works; test it). `cqi` units in the Display token need a container ancestor.

### Pitfall 9: shadcn variants keep their old look
**What goes wrong:** Buttons/Cards still show 10px radii, soft rings or a cream `dark:bg-input/30` tint in night.
**How to avoid:** edit the five `components/ui/*` files containing `ring-`/`rounded-xl` (Pattern 1), delete `xs`/`sm` button sizes from page-level use (44px targets), and set radius tokens literally.

### Pitfall 10: Tailwind `@max-*` is exclusive
**What goes wrong:** a "<= 640px" layout switches at 639px.
**How to avoid:** use `@max-[641px]:` (or `@max-[640.99px]`) where the sketch says `(max-width: 640px)`; breakpoints 640 / 900 / 980 per UI-SPEC.

### Pitfall 11: Title length vs 2-line spine legibility
**What goes wrong:** 44-char titles on 2 lines shrink the type to about 14 sleeve-units (about 24px on a 512px canvas), roughly 7px on a 160px grid sleeve (decorative at that size).
**How to avoid:** accept; spine type is part of artwork. Do not raise the cap above 44.

### Pitfall 12: Data assumptions of "16 tracks, 4 rounds, 4 people"
See Pattern 6 (11 non-16 sessions; 17-track bonus rows; 3 people in S25/S28/S32 so 3 pick-order squares; 3 tracks with no link).

### Pitfall 13: Production snapshot / schema skew
**What goes wrong:** Netlify build fails or renders without covers after the query adds `artwork_url`.
**Why:** the build reads the committed `data/archive.db`, not `local.db`.
**How to avoid:** one commit contains the schema change, the query change and the refreshed snapshot (`npm run db:snapshot`; it dumps `sessions tracks session_tracks contributors artist_tags`, which carries the new column in `CREATE TABLE`).

### Pitfall 14: Import replace-all wipes artwork
**What goes wrong:** a normal re-import (`DELETE FROM tracks` then insert [VERIFIED: route.ts:675-677]) resets every `artwork_url` to NULL unless the import writes it; manual Apple link overrides carry no artwork (`appleLinkOverrides` has no artwork column [VERIFIED: db/schema.ts]).
**How to avoid:** the import must set `artworkUrl` for catalog-relationship, recovered (via `recoveryFromSong`) and overridden tracks; add a final top-up pass (one batched `fetchCatalogSongs` over the plan's `appleId`s that still lack artwork) so overrides get art too.

### Pitfall 15: localStorage / matchMedia on prerendered pages
Read only in event handlers or effects, in try/catch. `ThemeToggle` already uses a mounted guard; reuse the pattern.

## Code Examples

### Apple artwork: capture, validate, render (Q3)
```ts
// lib/artwork.ts  (pure; no @/ imports so tsx tests run bare)
// Apple Artwork object: { url, width, height, bgColor, textColor1..4 } with {w}x{h} placeholders
// [CITED: https://developer.apple.com/documentation/applemusicapi/artwork]
export type AppleArtwork = { url?: string; width?: number; height?: number };

export function extractArtworkTemplate(a: AppleArtwork | undefined): string | null {
  const url = a?.url;
  return url && isAppleArtworkTemplate(url) ? url : null;
}
export function isAppleArtworkTemplate(url: string): boolean {
  try {
    const u = new URL(url.replace("{w}", "1").replace("{h}", "1").replace("{c}", "bb").replace("{f}", "jpg"));
    return u.protocol === "https:" && u.hostname.endsWith(".mzstatic.com") && url.includes("{w}") && url.includes("{h}");
  } catch { return false; }
}
export function artworkUrl(template: string, size: number): string {
  // {c} (crop code) and {f} (format) appear in some MusicKit templates [ASSUMED]
  return template.replaceAll("{w}", String(size)).replaceAll("{h}", String(size)).replaceAll("{c}", "bb").replaceAll("{f}", "jpg");
}
```
Where it hooks into the existing import (verified shapes): `AppleLibrarySong.relationships.catalog.data[0].attributes` and `AppleCatalogSong.attributes` in `lib/apple-music-client.ts` both need an optional `artwork?: { url?: string; width?: number; height?: number }`; `recoveryFromSong` in `lib/apple-catalog-match.ts` and `CatalogRecovery` gain `artworkUrl: string | null`; `rawAppleTracks` in `app/api/import/route.ts` gains `artworkUrl: extractArtworkTemplate(catalogItem?.attributes?.artwork) ?? recovered?.artworkUrl ?? null`; the `ImportPlan.sessionPlans[].tracks[]` type and the `trackRows` insert carry it. Precedence matches the existing chain "catalog relationship, then manual override, then recovery".

### Non-destructive backfill planner (Q3)
```ts
// lib/artwork-backfill.ts - pure core, I/O injected
export async function backfillArtwork(deps: {
  rows: { id: number; appleId: string }[];                       // tracks WHERE artwork_url IS NULL AND apple_id IS NOT NULL
  fetchSongs: (ids: string[]) => Promise<{ id: string; attributes?: { artwork?: AppleArtwork } }[]>;
  write: (updates: { appleId: string; artworkUrl: string }[]) => Promise<number>;
  log?: (s: string) => void;
}): Promise<{ requested: number; updated: number; notInCatalog: string[] }> {
  // distinct ids -> chunks of 100 (existing CATALOG_IDS_CHUNK; API max is 300 [CITED: Apple get-multiple-catalog-songs-by-id])
  // sequential requests; 429 -> honour Retry-After, exponential backoff, max 3 tries; a failed chunk is skipped, reported, retryable
  // write via: UPDATE tracks SET artwork_url = ? WHERE apple_id = ? AND artwork_url IS NULL   (idempotent, never overwrites, never deletes)
}
```
`fetchSongs` must use the **developer token only**: `fetchCatalogSong` already documents "catalog endpoints need no Music-User-Token, and the dashboard has none" [VERIFIED: lib/apple-music-client.ts doc comment], whereas `fetchCatalogSongs` currently sends `Music-User-Token` via `appleGet`. Add a dev-token-only batched variant (or make `userToken` optional) so the admin route needs no MusicKit authorisation. Scale: 484 distinct ids = 5 requests at 100/req. Admin route follows `app/api/apple-link-overrides/route.ts`: `auth.api.getSession` -> 401, `role !== "admin"` -> 403, before reading any body. Trigger: a small card beside `ImportTriggerCard` (button + result counts). Apple's rate limits are not published [ASSUMED; Apple returns 429], hence sequential + backoff.
**[BLOCKING] probe first:** before coding, log one real `catalogItem.attributes.artwork` from an import / one `GET /v1/catalog/gb/songs/{id}` to confirm `artwork.url` is present on the `?include=catalog` relationship data (strongly implied since `isrc`, `releaseDate`, `genreNames` are already read from it, but not verified here: no Apple credentials were used in this research).

### Drizzle schema + apply (Q5)
```ts
// db/schema.ts - add to `tracks`
  artworkUrl: text("artwork_url"), // Apple artwork template with {w}x{h}; null for YouTube-only / not yet backfilled
```
```bash
npm run db:push                       # drizzle-kit push -> ALTER TABLE tracks ADD COLUMN artwork_url text (non-destructive; precedent: 03-01 Task 3, commit 18a28a8 youtube_url)
sqlite3 local.db "PRAGMA table_info(tracks)" | grep artwork_url   # verify
# ...import/backfill populate local.db...
npm run db:snapshot                   # rewrites data/archive.db (dump includes the new column); commit it
```
Turso is described in CLAUDE.md/`.env.local.example` but production is the baked file snapshot [VERIFIED: netlify.toml `DATABASE_URL = "file:data/archive.db"`]; if a Turso DB is ever used, run the same `ALTER TABLE tracks ADD COLUMN artwork_url text` once (SQLite `ADD COLUMN` is not idempotent; `drizzle-kit push` diffs first so it is safe).

### Year colours (fail loudly) and contributor colours
```ts
// lib/year-colors.ts
export const YEAR_COLORS: Record<number, { bg: string; fg: string; accent: string }> = { /* 2021-2026 from UI-SPEC */ };
export function yearColors(year: number) {
  const c = YEAR_COLORS[year];
  if (!c) throw new Error(`No year colour defined for ${year}: add it to lib/year-colors.ts (no cycling, per UI-SPEC)`);
  return c;
}
```
`yearColors()` is called while prerendering `/sessions`, so `next build` fails when a 2027 session appears without a colour (satisfies "fail loudly at import or build").
`lib/contributor-colors.ts` (D-11) exports two views of the same data: CSS-var strings for DOM/Recharts (`var(--ink-mw)`, `var(--on-mw)`) and a day-theme `PRINT_INK` hex map for canvas/three/SVG where CSS variables cannot be read: `MW #c23a25`, `JG #2747b0`, `JS #e3a512`, `IT #187559` (D-11 values; JG/JS from the UI-SPEC table). Sleeves are theme-independent print objects, so canvas uses the day hexes always. Add a test that parses `app/globals.css` and asserts `--ink-*` day hexes equal `PRINT_INK`.

### Reference `deriveSleeveTitle` (generated the Pattern 3 table)
```ts
// lib/sleeve-title.ts - pure
const WHOLE = 44, CLIP = 44, MIN_HEAD = 12;
const MARK = /(?:^|\s)1[.)]\s/;
const STOP = new Set("a an the of in on for to and or with by whom who that is at from".split(" "));
const trimEnd = (s: string) => s.replace(/[\s.:;,\-–—]+$/, "");
const dropStop = (s: string) => { const w = s.split(" "); while (w.length > 2 && STOP.has(w[w.length - 1].toLowerCase())) w.pop(); return w.join(" "); };
function clauseEnd(s: string): number {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      if (/[.;:,]/.test(c) && /\s/.test(s[i + 1] ?? " ") && i >= MIN_HEAD) return i;
      if (c === " " && /[-–—]/.test(s[i + 1] ?? "") && s[i + 2] === " " && i >= MIN_HEAD - 4) return i;
    }
  }
  return -1;
}
function clip(s: string): string {
  if (s.length <= CLIP) return s;
  const cut = s.slice(0, CLIP + 1), sp = cut.lastIndexOf(" ");
  return trimEnd(dropStop(trimEnd(sp >= MIN_HEAD ? cut.slice(0, sp) : s.slice(0, CLIP)))) + "…";
}
export function deriveSleeveTitle(theme: string, n: number, date?: Date | null): string {
  const t = theme.replace(/\s+/g, " ").trim();
  const m = MARK.exec(t);
  if (m) {
    const lead = trimEnd(t.slice(0, m.index));
    if (!lead) return fallback(n, date);
    return clip(lead);
  }
  const whole = trimEnd(t);
  if (whole.length <= WHOLE) return whole;
  const e = clauseEnd(whole);
  return e > 0 ? clip(trimEnd(dropStop(trimEnd(whole.slice(0, e))))) : clip(whole);
}
// fallback(n, date): `WMT ${String(n).padStart(3,"0")}` + (date ? `\n${MMM YYYY upper}` : "")
```
Test fixtures: the 33-row table above (theme text is read from the snapshot in a one-off script; commit the expected strings, and assert S29/S17/S11/S33/S18/S27/S26/S30/S4 explicitly).

### Check Next's own morph CSS pattern (docs)
```css
/* [CITED: node_modules/next/dist/docs/01-app/02-guides/view-transitions.md] */
::view-transition-group(.morph) { animation-duration: 400ms; }
::view-transition-image-pair(.morph) { animation-name: via-blur; }
@keyframes via-blur { 30% { filter: blur(3px); } }
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Auth.js, `middleware.ts` | Better Auth, `proxy.ts` | Next 16 | Already adopted; do not add middleware |
| Hand-rolled FLIP between routes | React `<ViewTransition>` + `experimental.viewTransition` + `transitionTypes` on `Link` (since 16.2.0) | Next 16 / React canary | Use the shared `name` morph; `transitionTypes` available if direction CSS is wanted |
| `@media` for component layout | Tailwind v4 container queries | Tailwind 4.0 | Matches sketch rule "container queries, not media queries" |
| `next lint` / ESLint | Biome | Next 16 | `npm run lint` = `biome check .` |
| `@import` Google Fonts | `next/font/google` | n/a | Required by UI-SPEC |

**Deprecated/outdated for this phase:**
- Sketch `THREE` CDN import map: replaced by npm `three` (D-17).
- UI-SPEC "Archivo Narrow only to 400" and "type scale: 2 weights": superseded by D-10 (400/700/900).
- UI-SPEC "`sessions.sleeve_title`" and "Data prerequisites #2": superseded by D-05.
- UI-SPEC claim that the sketch pair-overlap "matches `lib/similarity.ts`": incorrect (Open Question 1).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `?include=catalog` relationship data carries `attributes.artwork` (not probed with live credentials) | Code Examples (Apple artwork) | Capture pass yields null; mitigated by the mandatory first-task probe and by the backfill/top-up pass (direct catalog fetch) |
| A2 | Apple rate limits unpublished; 429 on excess | Backfill | Backfill fails mid-way; sequential + backoff + idempotent re-run covers it |
| A3 | `view-transition-name` on an SVG inner `<g>` is unreliable, so use an HTML disc; duplicate/hidden names break the pair | Pattern 6/7, Pitfall 3 | If SVG works, the HTML disc is just extra work; if names collide the morph silently skips. Wave-0 spike recommended |
| A4 | A custom arc (lift, scale, 150 deg turn) is achievable via `::view-transition-image-pair(.disc-fly)` keyframes on top of the group morph | Pattern 7 | If not, fall back to a plain morph + a WAAPI rotation in `onShare` (`instance.new.animate`); ritual still works |
| A5 | CSS variables as SVG `fill="var(--x)"` resolve in Recharts output | Pattern 8 | Fall back to reading `getComputedStyle` colours in the client component |
| A6 | Position label `E1` (or "BONUS") for tracks 17+ | Pattern 6 | Cosmetic; planner/user may prefer another label |
| A7 | Template tokens `{c}` and `{f}` may appear in Apple artwork URLs | Code Examples | Harmless: `artworkUrl()` substitutes them; unmatched tokens just never occur |
| A8 | Firefox/Safari without same-document view-transition support degrade to the no-morph path | Pattern 7 | Morph absent there; Snappy-without-pairing still lands correctly |
| A9 | Apple catalog image hosts other than `is1-ssl` (e.g. `is2-ssl`...) exist; allow `*.mzstatic.com` | Code Examples | If wrong the host check is merely looser than needed; all 489 sketch URLs are `is1-ssl` [VERIFIED] |
| A10 | `three` named imports tree-shake well enough that the crate chunk stays reasonable (only `sideEffects` verified, not measured) | Standard Stack | Larger chunk than hoped; still isolated to the crate view; measure with `next build` output |

## Open Questions

1. **Pair-overlap formula conflict (needs a decision before the wall slice).**
   - What we know: UI-SPEC and `analytics-profiles.md` say "Pair overlap = 0.4 x cos(genre) + 0.3 x cos(decade) + 0.3 x cos(artist counts)" and that it matches `lib/similarity.ts`. The sketch source has `const WEIGHTS = { genre: 0.4, era: 0.3, artist: 0.3 };` [VERIFIED: sources/005-analytics/index.html:467]. The live code has `export const SIMILARITY_WEIGHTS = { artist: 0.7, genre: 0.3 } as const;` (no era term) [VERIFIED: lib/similarity.ts:11], and `lib/similarity.test.ts:64` asserts `assert.deepEqual(SIMILARITY_WEIGHTS, { artist: 0.7, genre: 0.3 });`. Wildcard maths agrees (genre 0.5 + decade 0.5).
   - What's unclear: whether the user wants the wall to show the sketch's numbers or the Phase 4 numbers.
   - Recommendation: **keep the live formula** (CONTEXT: "no new statistics", D-16 "lib stats functions and their tests stay"; Phase 4 D-04 "weighted toward artists"). The wall's headline `%` and pair ranking come from `buildOverlapMatrix`; per-dimension bars use `cosineSimilarity`. Do not port the sketch weights. If the user prefers 0.4/0.3/0.3, that is a separate decision touching `lib/similarity.ts`, its test and 04-CONTEXT.
2. **Bonus tracks (positions 17+) and short sessions.** 11 sessions are non-16 (Pattern 6). Recommend: `rounds = ceil(min(n,16)/4)`, trailing `BONUS` group for 17+, `E1` label, deck arm guards n=1. Confirm label wording at plan time.
3. **three.js version:** recommend pinning `0.180.0` (sketch-validated) rather than the current 0.187.0; UI-SPEC already says `three@0.180`. No action unless the user wants latest.
4. **Year chips 2022/2023 contrast (3.77 / 3.93 at 12px):** D-11 fixes person chips only. Recommend applying `#c23a25` / `#187559` as the 2022/2023 `bg` too (4.55 / 4.80). Needs a user nod because year colours were locked by the theme.
5. **Does the shared `disc` need Safari/Firefox parity?** Unknown; the plan should treat the morph as progressive enhancement (A8).
6. **Hydration of a server-rendered shelf whose sleeves are canvas-only.** D-08 means no server-rendered artwork; the prerendered grid is a link list/skeleton and sleeves paint after hydration. Confirm this is acceptable for "useful before JS".

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Next 16 (needs >= 20.9) | yes | v24.22.0 (Netlify pins 22) | none needed |
| npm | installs/scripts | yes | 11.19.1 | none needed |
| sqlite3 CLI | data checks, `db:snapshot` | yes | present (used throughout) | none needed |
| `npx tsx` | `lib/*.test.ts` pattern | yes (used by existing tests; resolves via npx) | not pinned in package.json | add `tsx` as devDependency if offline runs matter |
| three / @types/three | crate | no (not installed) | 0.180.0 target | install in Slice 2 (or Slice 1 to retire risk early) |
| Apple developer credentials (`APPLE_*` in `.env.local`) | artwork capture/backfill | file exists; contents not read | n/a | none: the probe/backfill need them; run locally by the admin |
| Browser automation (Playwright etc.) | automated UI checks | no | n/a | manual UAT checklist (the `claude-in-chrome` skill can drive a browser if the user opts in) |
| Netlify build | publish | n/a locally | n/a | verify with `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build` (docs/DEPLOY.md) |

**Missing dependencies with no fallback:** none.
**Missing dependencies with fallback:** three (install), browser automation (manual checklist).

## Validation Architecture

> `workflow.nyquist_validation` is `false` in `.planning/config.json`, so no formal Nyquist section is required; included because the orchestrator asked (Q8).

### Test Framework
| Property | Value |
|----------|-------|
| Framework | none installed; self-running `node:assert/strict` files executed with `npx tsx lib/<name>.test.ts` [VERIFIED: lib/repeats.test.ts header and tail `run()`] |
| Config file | none |
| Quick run command | `npx tsx lib/<name>.test.ts` |
| Full suite command | `for f in lib/*.test.ts; do npx tsx "$f" || exit 1; done` (suggest adding as `"test"` script) then `npm run lint && npm run typecheck && npm run build` |

### Phase Requirements -> Test Map
| Req | Behavior | Test Type | Automated Command | File Exists? |
|-----|----------|-----------|-------------------|-------------|
| SC-2 | `deriveSleeveTitle` on all 33 themes (table above) | unit | `npx tsx lib/sleeve-title.test.ts` | Wave 0 |
| SC-2 | `artworkUrl`, `extractArtworkTemplate`, host/placeholder validation | unit | `npx tsx lib/artwork.test.ts` | Wave 0 |
| SC-2 | Backfill planner: dedupe, chunking <= 100, idempotent (only NULLs), 429 retry, missing ids reported (injected fetch/write) | unit | `npx tsx lib/artwork-backfill.test.ts` | Wave 0 |
| SC-2 | Import capture: artwork precedence catalog > override > recovery; `recoveryFromSong` carries artwork | unit | extend `lib/apple-catalog-match.test.ts` | exists, extend |
| SC-2 | `fit()` with injected `measure` returns <= 2 lines, never null for any of the 33 derived titles | unit | `npx tsx lib/sleeve-layout.test.ts` | Wave 0 |
| SC-1 | WCAG contrast of every token pair (day/night, `--on-*`, D-11/D-12), tokens parsed from `app/globals.css`; `PRINT_INK` equals CSS hexes | unit | `npx tsx lib/contrast.test.ts` | Wave 0 |
| SC-1 | `yearColors(2027)` throws; 2021-2026 defined | unit | `npx tsx lib/year-colors.test.ts` | Wave 0 |
| SC-3 | `groupIntoCrates`: 2021-26 -> 3 crates, newest-first, 2027 -> 4th crate, single-year crate | unit | `npx tsx lib/crates.test.ts` | Wave 0 |
| SC-5 | `chooseMode`: reduced always wins, first open ritual, later snappy; opened-set store with injected storage incl. throwing storage | unit | `npx tsx lib/transition-mode.test.ts` | Wave 0 |
| SC-4 | `roundPrompts`: part count == rounds, <= 140 chars, n=17 uses rounds = ceil(min(n,16)/4), n=4/12/15 | unit | `npx tsx lib/round-prompts.test.ts` | Wave 0 |
| SC-6 | Genre-family map covers every `GENRE_MAP`/`APPLE_GENRE_MAP` value; radar shared-max scaling | unit | `npx tsx lib/genre-families.test.ts` | Wave 0 |
| SC-6 | Stats unchanged | unit | existing `similarity|analytics|wrapped|repeats|genre-whitelist` tests stay green | exist |
| SC-1..6 | Type + lint + prerender succeed (incl. `yearColors` throw-on-missing, no SSR `three`) | build | `npm run typecheck && npm run lint && npm run build` | exist |
| SC-3 | Crate renders, flick/pull-up/keys, WebGL-off -> grid + notice, no leaked contexts across navigations | manual (browser) | n/a | manual checklist |
| SC-2 | Fonts ready before first paint, covers repaint, CORS untainted, S5/S25/S32 tiles | manual (browser) | n/a | manual checklist |
| SC-5 | Ritual waits indefinitely, snappy ~1.2s, reduced cross-fade, morph pairs (prod build), Esc cancels, focus trap | manual (browser, `build && start`) | n/a | manual checklist |
| SC-4 | Deck arm walks 31 -> 51 deg, 375px mobile bar, 44px targets, no audio | manual | n/a | manual checklist |
| SC-1 | Day/night parity, reduced motion, keyboard-only walk-through | manual | n/a | manual checklist |

### Sampling Rate
- **Per task commit:** the touched module's `npx tsx lib/<x>.test.ts` plus `npm run typecheck`.
- **Per wave merge:** full test loop + `npm run lint` + `npm run build`.
- **Phase gate:** all green plus the manual browser checklist on a production build (`npm run build && npm start`).

### Wave 0 Gaps
- [ ] `lib/sleeve-title.test.ts`, `lib/artwork.test.ts`, `lib/artwork-backfill.test.ts`, `lib/sleeve-layout.test.ts`
- [ ] `lib/contrast.test.ts`, `lib/year-colors.test.ts`, `lib/crates.test.ts`, `lib/transition-mode.test.ts`, `lib/round-prompts.test.ts`, `lib/genre-families.test.ts`
- [ ] `types/react-canary.d.ts` (needed before any `ViewTransition` import typechecks)
- [ ] Apple artwork probe (log one `attributes.artwork`), then schema push

## Security Domain

`security_enforcement` is not set to `false`, so it applies.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no change | Better Auth (existing) |
| V3 Session Management | no change | Better Auth (existing) |
| V4 Access Control | yes | Backfill route copies the existing pattern: `auth.api.getSession` -> 401, `role !== "admin"` -> 403, before reading the body [VERIFIED: app/api/apple-link-overrides/route.ts] |
| V5 Input Validation | yes | Validate artwork URLs before storing/rendering (`https`, `*.mzstatic.com`, contains `{w}` and `{h}`); zod for any route payload; deck/liner text rendered as React text, not HTML |
| V6 Cryptography | no change | `jose` ES256 dev token is server-only; never expose it to client code |
| V12/V14 Config | yes | No CSP is configured today (`next.config.ts`, `netlify.toml` have none); if one is added later, `img-src` must allow `https://is1-ssl.mzstatic.com` (and `https://*.mzstatic.com`) |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Unauthenticated/non-admin hits the backfill | Elevation of privilege | 401/403 gates before body parse; no state change otherwise |
| Stored URL from an upstream API rendered into `src` | Tampering / XSS-adjacent | Host + scheme allow-list at write time; `<img>`/`Image.src` only (never `innerHTML`); `rel="noopener noreferrer"` on external Listen links |
| Developer JWT leakage | Information disclosure | Keep token generation in server modules; backfill runs server-side; never return the token |
| `dangerouslySetInnerHTML` for SVG deck | XSS | Port `deckSVG()` as JSX |
| Hotlinking third-party CDN | Availability/privacy | Accepted by D-09; images carry no cookies (`crossOrigin="anonymous"`); fallback tiles on failure |
| localStorage use | Information disclosure | Stores only opened session numbers; no PII |

## Sources

### Primary (HIGH confidence)
- Repo files read this session: `app/globals.css`, `app/layout.tsx`, `lib/contributor-colors.ts`, `lib/similarity.ts` (+ test), `lib/analytics.ts`, `lib/wrapped.ts`, `lib/genre-whitelist.ts`, `lib/repeats.ts`, `lib/apple-music-client.ts`, `lib/apple-catalog-match.ts`, `app/api/import/route.ts`, `app/api/apple-link-overrides/route.ts`, `db/schema.ts`, `drizzle.config.ts`, `components/ArchiveClient.tsx`, `GlobalHeader.tsx`, `ThemeToggle.tsx`, `ContributorChip.tsx`, `components/ui/button.tsx`, `card.tsx`, `netlify.toml`, `docs/DEPLOY.md`, `package.json`, `biome.json`, `tsconfig.json`
- `node_modules/next/dist/docs/01-app/...`: `viewTransition.md` (flag), `view-transitions.md` (guide), `link.md` (`transitionTypes`, v16.2.0), `prefetching.md`, `lazy-loading.md`, `font.md`; `next/dist/compiled/@next/font/dist/google/font-data.json` (font axes)
- Local data: `local.db` (33 sessions, 501 tracks, per-session counts, themes); `.next/dev` CSS (font-family emission)
- Reproduced `TS2724` and its fix with `react/canary` types; computed WCAG contrast (node script)
- Context7 `/reactjs/react.dev` (ViewTransition share/events/caveats), `/mrdoob/three.js` (dispose, `forceContextLoss`, `WebGLRenderer.dispose`), `/tailwindlabs/tailwindcss.com` (container query variants)
- Apple developer JSON docs: `https://developer.apple.com/tutorials/data/documentation/applemusicapi/artwork.json` (Artwork properties, `{w}x{h}` url placeholders), `.../get-multiple-catalog-songs-by-id.json` ("The maximum fetch limit is 300")
- `gsd-tools query package-legitimacy check` for `three`, `@types/three` (OK); `npm view` for versions, `sideEffects`, dependencies
- Live curl of mzstatic image headers (CORS `*`, 80/160/600 px)
- Sketch skill: `SKILL.md`, all six `references/*.md`, `sources/005-analytics/index.html` (WEIGHTS, FAMS), `sources/themes/mosaic.js` (`fit`), `sources/003-crate-dig/index.html` (three setup, touch-action), `sources/004-session-release/index.html` (`roundPrompts`)

### Secondary (MEDIUM confidence)
- MDN CanvasRenderingContext2D.letterSpacing (Baseline 2025, via WebFetch summary); MDN View Transition API page (uniqueness of names; support table not retrievable)

### Tertiary (LOW confidence)
- Browser behaviour of `view-transition-name` on inner SVG elements, Safari/Firefox view-transition parity, Apple rate limits (training knowledge; tagged `[ASSUMED]`)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - versions and flags verified against the installed Next, npm registry and the seam
- Architecture: MEDIUM-HIGH - patterns come from validated sketches and documented React/Next semantics; the HTML-disc morph and arc keyframes are untested here
- Pitfalls: HIGH for repo-specific ones (types, snapshot skew, replace-all, non-16 sessions, fonts); MEDIUM for browser-behaviour ones
- Data facts (themes, counts, formulas): HIGH - read from `local.db` and source this session

**Research date:** 2026-12-08
**Valid until:** 2027-01-07 (30 days) for stable pieces; re-check `experimental.viewTransition` semantics and three.js version if the phase slips past a Next minor bump
