# Phase 5: Record-shop redesign - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the generic dashboard look with the record-shop identity validated in sketches 001–006:
- the paper-and-ink theme (day and night);
- label-house mosaic sleeves for every session;
- the three.js crate dig on `/sessions`;
- the SL-1210 turntable session page;
- the crate-to-deck gatefold transition;
- the staff-picks analytics wall.

The visual, interaction and copy contract is the approved `05-UI-SPEC.md`. This file records the implementation decisions on top of it. Where the two disagree, **this file wins**. Each place it does is flagged as "supersedes UI-SPEC".

Not in scope:
- no new statistics;
- no audio playback;
- no new admin capabilities beyond those listed here.

</domain>

<decisions>
## Implementation Decisions

### Delivery order (Mode: mvp)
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

### Sleeves & artwork data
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

### Visual calls (resolving the UI-SPEC checker flags)
- **D-10:** Archivo Narrow labels use **weight 700, as sketched** (supersedes the UI-SPEC typography of Narrow at 400). The type system is now **three weights: 400 / 700 / 900**. Load exactly those through `next/font`.
- **D-11:** **Darken MW and IT in the day theme, everywhere:**
  - MW `#c23a25`;
  - IT `#187559`.

  These replace the sketch values for fills, strips and text alike, so small paper text on these inks meets 4.5:1. Update `lib/contributor-colors.ts` and the token table to match.
- **D-12:** The **night `--destructive` gets its own cooler crimson**, distinct from the night accent and MW's ink. The exact value is Claude's discretion; it must pass 4.5:1 on the night paper.
- **D-13:** **Keep "Spin" and "Latest"** as visible single-word labels. Give them fuller accessible names, e.g. `aria-label="Spin through picks"` and `"Back to latest"`.

### Crate & old views
- **D-14:** The **3D crate is the default on every device, phones included**. It uses the touch and swipe handling from sketches 002 and 003. If WebGL isn't available, or the context fails, it falls back to the grid automatically.
- **D-15:** `/sessions` keeps **all four views**: crate, grid, table and timeline. The last three are restyled, as the UI-SPEC has it.
- **D-16:** **Retire the old analytics components** into the staff wall:
  - `OverlapHeatmap`, `WrappedCard`, `EraBarChart`, `TopArtistsBarChart`, `WildcardRanking` and `TasteProfileRadar` are replaced.
  - Delete them once the wall ships.
  - The `lib/` stats functions and their tests stay. Head-to-heads, the wildcard bin and the staff cards consume them.
- **D-17:** **three.js comes from npm** (`npm i three`, plus `@types/three`). It loads through a dynamic import only on the crate view (and the transition), so other routes don't pay for it.

### Post-research decisions (2026-12-08, from 05-RESEARCH.md open questions)
- **D-18:** **Pair overlap uses the sketch formula:** 0.4 × cos(genre) + 0.3 × cos(decade) + 0.3 × cos(artist counts).
  - It replaces the live `SIMILARITY_WEIGHTS = { artist: 0.7, genre: 0.3 }` in `lib/similarity.ts`. Update the formula and `lib/similarity.test.ts` together, so the published overlap percentages change on purpose.
  - The wildcard formula is unchanged: 1 − cos(person vector, group centroid), with the vector = 0.5 genre share + 0.5 decade share.
  - This is the one sanctioned exception to D-16 and the UI-SPEC's "stats unchanged" rule. No other statistic changes.

  — **Reversibility:** costly — it changes a published stat and its tests, and the Phase 4 CONTEXT D-04 (artist+genre blend) is superseded for overlap.
- **D-19:** **Darken the 2022 and 2023 year colours** for small chip text, the same way as D-11. The 2022 and 2023 year chips reuse `#c23a25` and `#187559` respectively (exact year mapping per RESEARCH), so every 12px chip meets 4.5:1.
- **D-20:** **Pin three.js to the latest release, 0.187.0** (`three@0.187.0`, plus the matching `@types/three`), not the sketch's 0.180. Adapt the sketch code to any API changes between 0.180 and 0.187.

### Claude's Discretion
- Label and rule for the bonus pick (17th track) and non-16 sessions; RESEARCH assumes `E1`/BONUS and `ceil(min(n,16)/4)` rounds.
- Treat the view-transition morph as progressive enhancement in browsers without support.
- What renders before JS on `/sessions` (a prerendered link list or skeleton shelf; D-08 rules out server-rendered artwork).
- The exact clause and word cut points in the D-06 derive rule for unnumbered long themes.
- The night destructive colour value (D-12).
- How the canvas sleeve cache is structured (in-memory module cache, `ImageBitmap`, etc.).
- How the backfill is triggered (admin button vs script), as long as it's admin-only and non-destructive.
- Everything already left to the UI-SPEC's "defaults" row that this file doesn't override.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design contract
- `.planning/phases/05-record-shop-redesign/05-UI-SPEC.md` is the approved UI design contract: tokens, type, colour, copy and screen and interaction contracts. Where it conflicts with D-05, D-06, D-10, D-11 or D-12 above, this CONTEXT wins.
- `.planning/ROADMAP.md` § Phase 5 has the six success criteria.

### Sketch findings (validated patterns)
- `.claude/skills/sketch-findings-warwick-massive-tunage/SKILL.md` is the index: design direction and the findings table.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/visual-identity-and-theme.md` covers the tokens, person scopes and container-query patterns.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/sleeves-and-artwork.md` covers the mosaic sleeve canvas, the fallbacks and the font-ready gate.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/crate-browsing-3d.md` covers the three.js crate, dividers, input and a11y fallback.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/session-release.md` covers the turntable, the running order and the liner notes.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/crate-to-deck-transition.md` covers the WebGL to DOM hand-off, the ritual, snappy and reduced modes, and the `ViewTransition`.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/analytics-profiles.md` covers the staff wall, the radar and the 8 families.
- `.claude/skills/sketch-findings-warwick-massive-tunage/sources/` holds the sketch sources 001–006 and the shared `themes/` (`mosaic.js`, `wmt-data.js`, `wmt-artwork.js`), including `sources/005-analytics/` for the genre clean-up, families and trivia rules, ported exactly.

### Prior phase decisions
- `.planning/phases/03-archive-browsing/03-CONTEXT.md` covers the `/sessions` routes, the view toggle, client-side search and the open-in links (Apple and YouTube only).
- `.planning/phases/04-analytics/04-CONTEXT.md` covers the stat definitions (similarity, wildcard, genre whitelist) that the wall must keep.
- `.planning/phases/02-import-pipeline/02-CONTEXT.md` covers the import pipeline (MusicKit, replace-all) that D-07 extends.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/similarity.ts`, `lib/analytics.ts`, `lib/wrapped.ts`, `lib/repeats.ts` and `lib/genre-whitelist.ts`, all with tests, hold the stats. The wall consumes them; stats are unchanged.
- `lib/contributor-colors.ts` is the contributor colour source. Update it for D-11.
- `components/ThemeProvider.tsx` and `ThemeToggle.tsx` use `next-themes` with `attribute="class"`, and `.dark` becomes the night shop.
- `components/ui/*` are the shadcn primitives (button, card, select, table, chart, tooltip, …), re-themed and not replaced.
- `components/ArchiveClient.tsx` has the existing view toggle and client-side search on `/sessions`. Extend it with the crate view.
- `components/SessionTimeline.tsx`, `SessionCard.tsx` and `ContributorChip.tsx` get restyled.
- `components/SessionDateTable.tsx`, `ImportTriggerCard.tsx`, `AttributionErrorCard.tsx` and `AppleLinkOverridesCard.tsx` are admin and restyle only. The artwork backfill trigger can live next to `ImportTriggerCard`.
- `lib/apple-music-client.ts` and `lib/apple-catalog-match.ts` run the import catalog pass, which is where `artwork_url` gets captured.

### Established Patterns
- Next 16 App Router and RSC: the server aggregates, and client components render charts and interaction.
- Drizzle schema lives in `db/schema.ts`, and migrations go through `drizzle-kit`.
- Biome for lint and format, npm as the package manager, static prerender on Netlify.
- There's no three.js yet and no `artwork_url` column yet.

### Integration Points
- `db/schema.ts` gains `tracks.artwork_url`. There is **no** `sleeve_title` column (D-05).
- `app/api/import/*` gets artwork capture plus the backfill route.
- `app/sessions/page.tsx` gets the crate as the default view. `app/sessions/[sessionNumber]/page.tsx` gets the turntable. `app/analytics/page.tsx` gets the staff wall.
- `next.config.ts` needs view transitions enabled, plus mzstatic in `images.remotePatterns` / CSP if `next/image` is used.
- `app/globals.css` gets the token layer.

</code_context>

<specifics>
## Specific Ideas

- The gatefold ritual waits indefinitely for a click, as the user asked in sketch 006. Snappy takes about 1.2s; the user rejected ×0.3 as far too fast.
- Theme length data from the archive:
  - average 100 chars, max 469 (S33);
  - S17, S11 and S33 start straight away with numbered prompts;
  - S29 has a short lead ("Complete Nonsense").

  Use these as derive-rule test fixtures.
- All 33 sessions are dated, so there's no undated sleeve treatment. Year colours past 2026: a new colour is picked when the year arrives, and a missing colour fails loudly (UI-SPEC).

</specifics>

<deferred>
## Deferred Ideas

None. The discussion stayed within the phase scope.

</deferred>

---

*Phase: 05-record-shop-redesign*
*Context gathered: 2026-12-08*redesign - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the generic dashboard look with the record-shop identity validated in sketches 001–006:
- the paper-and-ink theme (day and night);
- label-house mosaic sleeves for every session;
- the three.js crate dig on `/sessions`;
- the SL-1210 turntable session page;
- the crate-to-deck gatefold transition;
- the staff-picks analytics wall.

The visual, interaction and copy contract is the approved `05-UI-SPEC.md`. This file records the implementation decisions on top of it. Where the two disagree, **this file wins**. Each place it does is flagged as "supersedes UI-SPEC".

Not in scope:
- no new statistics;
- no audio playback;
- no new admin capabilities beyond those listed here.

</domain>

<decisions>
## Implementation Decisions

### Delivery order (Mode: mvp)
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

### Sleeves & artwork data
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

### Visual calls (resolving the UI-SPEC checker flags)
- **D-10:** Archivo Narrow labels use **weight 700, as sketched** (supersedes the UI-SPEC typography of Narrow at 400). The type system is now **three weights: 400 / 700 / 900**. Load exactly those through `next/font`.
- **D-11:** **Darken MW and IT in the day theme, everywhere:**
  - MW `#c23a25`;
  - IT `#187559`.

  These replace the sketch values for fills, strips and text alike, so small paper text on these inks meets 4.5:1. Update `lib/contributor-colors.ts` and the token table to match.
- **D-12:** The **night `--destructive` gets its own cooler crimson**, distinct from the night accent and MW's ink. The exact value is Claude's discretion; it must pass 4.5:1 on the night paper.
- **D-13:** **Keep "Spin" and "Latest"** as visible single-word labels. Give them fuller accessible names, e.g. `aria-label="Spin through picks"` and `"Back to latest"`.

### Crate & old views
- **D-14:** The **3D crate is the default on every device, phones included**. It uses the touch and swipe handling from sketches 002 and 003. If WebGL isn't available, or the context fails, it falls back to the grid automatically.
- **D-15:** `/sessions` keeps **all four views**: crate, grid, table and timeline. The last three are restyled, as the UI-SPEC has it.
- **D-16:** **Retire the old analytics components** into the staff wall:
  - `OverlapHeatmap`, `WrappedCard`, `EraBarChart`, `TopArtistsBarChart`, `WildcardRanking` and `TasteProfileRadar` are replaced.
  - Delete them once the wall ships.
  - The `lib/` stats functions and their tests stay. Head-to-heads, the wildcard bin and the staff cards consume them.
- **D-17:** **three.js comes from npm** (`npm i three`, plus `@types/three`). It loads through a dynamic import only on the crate view (and the transition), so other routes don't pay for it.

### Post-research decisions (2026-12-08, from 05-RESEARCH.md open questions)
- **D-18:** **Pair overlap uses the sketch formula:** 0.4 × cos(genre) + 0.3 × cos(decade) + 0.3 × cos(artist counts).
  - It replaces the live `SIMILARITY_WEIGHTS = { artist: 0.7, genre: 0.3 }` in `lib/similarity.ts`. Update the formula and `lib/similarity.test.ts` together, so the published overlap percentages change on purpose.
  - The wildcard formula is unchanged: 1 − cos(person vector, group centroid), with the vector = 0.5 genre share + 0.5 decade share.
  - This is the one sanctioned exception to D-16 and the UI-SPEC's "stats unchanged" rule. No other statistic changes.

  — **Reversibility:** costly — it changes a published stat and its tests, and the Phase 4 CONTEXT D-04 (artist+genre blend) is superseded for overlap.
- **D-19:** **Darken the 2022 and 2023 year colours** for small chip text, the same way as D-11. The 2022 and 2023 year chips reuse `#c23a25` and `#187559` respectively (exact year mapping per RESEARCH), so every 12px chip meets 4.5:1.
- **D-20:** **Pin three.js to the latest release, 0.187.0** (`three@0.187.0`, plus the matching `@types/three`), not the sketch's 0.180. Adapt the sketch code to any API changes between 0.180 and 0.187.

### Claude's Discretion
- Label and rule for the bonus pick (17th track) and non-16 sessions; RESEARCH assumes `E1`/BONUS and `ceil(min(n,16)/4)` rounds.
- Treat the view-transition morph as progressive enhancement in browsers without support.
- What renders before JS on `/sessions` (a prerendered link list or skeleton shelf; D-08 rules out server-rendered artwork).
- The exact clause and word cut points in the D-06 derive rule for unnumbered long themes.
- The night destructive colour value (D-12).
- How the canvas sleeve cache is structured (in-memory module cache, `ImageBitmap`, etc.).
- How the backfill is triggered (admin button vs script), as long as it's admin-only and non-destructive.
- Everything already left to the UI-SPEC's "defaults" row that this file doesn't override.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design contract
- `.planning/phases/05-record-shop-redesign/05-UI-SPEC.md` is the approved UI design contract: tokens, type, colour, copy and screen and interaction contracts. Where it conflicts with D-05, D-06, D-10, D-11 or D-12 above, this CONTEXT wins.
- `.planning/ROADMAP.md` § Phase 5 has the six success criteria.

### Sketch findings (validated patterns)
- `.claude/skills/sketch-findings-warwick-massive-tunage/SKILL.md` is the index: design direction and the findings table.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/visual-identity-and-theme.md` covers the tokens, person scopes and container-query patterns.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/sleeves-and-artwork.md` covers the mosaic sleeve canvas, the fallbacks and the font-ready gate.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/crate-browsing-3d.md` covers the three.js crate, dividers, input and a11y fallback.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/session-release.md` covers the turntable, the running order and the liner notes.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/crate-to-deck-transition.md` covers the WebGL to DOM hand-off, the ritual, snappy and reduced modes, and the `ViewTransition`.
- `.claude/skills/sketch-findings-warwick-massive-tunage/references/analytics-profiles.md` covers the staff wall, the radar and the 8 families.
- `.claude/skills/sketch-findings-warwick-massive-tunage/sources/` holds the sketch sources 001–006 and the shared `themes/` (`mosaic.js`, `wmt-data.js`, `wmt-artwork.js`), including `sources/005-analytics/` for the genre clean-up, families and trivia rules, ported exactly.

### Prior phase decisions
- `.planning/phases/03-archive-browsing/03-CONTEXT.md` covers the `/sessions` routes, the view toggle, client-side search and the open-in links (Apple and YouTube only).
- `.planning/phases/04-analytics/04-CONTEXT.md` covers the stat definitions (similarity, wildcard, genre whitelist) that the wall must keep.
- `.planning/phases/02-import-pipeline/02-CONTEXT.md` covers the import pipeline (MusicKit, replace-all) that D-07 extends.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/similarity.ts`, `lib/analytics.ts`, `lib/wrapped.ts`, `lib/repeats.ts` and `lib/genre-whitelist.ts`, all with tests, hold the stats. The wall consumes them; stats are unchanged.
- `lib/contributor-colors.ts` is the contributor colour source. Update it for D-11.
- `components/ThemeProvider.tsx` and `ThemeToggle.tsx` use `next-themes` with `attribute="class"`, and `.dark` becomes the night shop.
- `components/ui/*` are the shadcn primitives (button, card, select, table, chart, tooltip, …), re-themed and not replaced.
- `components/ArchiveClient.tsx` has the existing view toggle and client-side search on `/sessions`. Extend it with the crate view.
- `components/SessionTimeline.tsx`, `SessionCard.tsx` and `ContributorChip.tsx` get restyled.
- `components/SessionDateTable.tsx`, `ImportTriggerCard.tsx`, `AttributionErrorCard.tsx` and `AppleLinkOverridesCard.tsx` are admin and restyle only. The artwork backfill trigger can live next to `ImportTriggerCard`.
- `lib/apple-music-client.ts` and `lib/apple-catalog-match.ts` run the import catalog pass, which is where `artwork_url` gets captured.

### Established Patterns
- Next 16 App Router and RSC: the server aggregates, and client components render charts and interaction.
- Drizzle schema lives in `db/schema.ts`, and migrations go through `drizzle-kit`.
- Biome for lint and format, npm as the package manager, static prerender on Netlify.
- There's no three.js yet and no `artwork_url` column yet.

### Integration Points
- `db/schema.ts` gains `tracks.artwork_url`. There is **no** `sleeve_title` column (D-05).
- `app/api/import/*` gets artwork capture plus the backfill route.
- `app/sessions/page.tsx` gets the crate as the default view. `app/sessions/[sessionNumber]/page.tsx` gets the turntable. `app/analytics/page.tsx` gets the staff wall.
- `next.config.ts` needs view transitions enabled, plus mzstatic in `images.remotePatterns` / CSP if `next/image` is used.
- `app/globals.css` gets the token layer.

</code_context>

<specifics>
## Specific Ideas

- The gatefold ritual waits indefinitely for a click, as the user asked in sketch 006. Snappy takes about 1.2s; the user rejected ×0.3 as far too fast.
- Theme length data from the archive:
  - average 100 chars, max 469 (S33);
  - S17, S11 and S33 start straight away with numbered prompts;
  - S29 has a short lead ("Complete Nonsense").

  Use these as derive-rule test fixtures.
- All 33 sessions are dated, so there's no undated sleeve treatment. Year colours past 2026: a new colour is picked when the year arrives, and a missing colour fails loudly (UI-SPEC).

</specifics>

<deferred>
## Deferred Ideas

None. The discussion stayed within the phase scope.

</deferred>

---

*Phase: 05-record-shop-redesign*
*Context gathered: 2026-12-08*
