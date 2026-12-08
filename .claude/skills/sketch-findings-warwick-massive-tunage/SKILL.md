---
name: sketch-findings-warwick-massive-tunage
description: Validated design decisions, CSS and three.js patterns, and visual direction from sketch experiments (record-shop identity, label-house mosaic sleeves with Apple Music artwork, three-crate 3D dig with year dividers, session page on a 1210-style turntable with liner notes, crate-to-deck transition through an on-page gatefold, staff-picks analytics with taste-shape radars). Auto-loaded during UI implementation on warwick-massive-tunage.
---

<context>
## Project: warwick-massive-tunage

Bring the archive to life as a **record collection**. Each session is a *release* with its own sleeve,
and the archive is something you dig through. The feel is warm, printed and tactile, like a record
shop, rather than a generic dashboard. Collector-grade catalogue details (catalogue numbers, credits,
tracklists) sit alongside the sleeve as identity. 3D (three.js) is used only where it earns its place,
and it earned it for browsing.

Reference points: record label sleeves (house styles where the cover is the identity) and
Discogs / Bandcamp (catalogue browsing, grids of covers, release metadata).

Sketch sessions wrapped: 2026-12-08 (001–003, then 004–005, then 006)
</context>

<design_direction>
## Overall Direction

- **Palette:**
  - warm paper `#efe7d8` and near-black ink `#1c1a16`;
  - one spot colour per contributor: MW vermilion, JG cobalt, JS chrome yellow, IT bottle green;
  - one colour per year for sleeves and dividers;
  - a dark "Shop (night)" variant.
- **Typography:**
  - Archivo 900 for display and sleeve type;
  - Archivo Narrow for small spaced-out labels;
  - Fraunces italic for themes and artist names;
  - Space Mono for catalogue numbers, dates and durations.
- **Shapes:** square corners, 1.5–2px ink borders, and printed offset shadows (`6px 6px 0 ink`).
- **Sleeves:** the label house style with a 4×4 mosaic of the session's real Apple Music album covers.
  Each tile has a strip in the picker's colour, the title runs vertically down a year-coloured spine, and
  a footer holds the catalogue number, pick-order squares and date.
- **Browsing:** three side-by-side three.js crates of two years each, newest first, with shop-style year
  dividers whose tabs stick up. Flick with ↑/↓, change crate with ←/→, and pull a record straight up to
  see its tracklist with per-track covers.
- **Session page:** the record goes on a turntable drawn after an SL-1210, with the current pick's cover
  as the centre label. The tonearm walks inward as you step through the picks (demo pacing only; it
  never plays audio, and Listen links out). The running order is grouped by round with each round's
  prompt, and a liner-notes card sits below it. Phones get a sticky now-playing bar.
- **Crate → deck:** clicking a record runs an automatic transition. On the first open of a session
  (the ritual), the sleeve leaves the 3D crate at its screen position and opens on the page as the
  gatefold. It **waits for a click** on the liner notes, then the record flies onto the platter and
  the arm cues. Repeat opens are snappy (about 1.2s, no gatefold); reduced motion is a cross-fade.
- **Analytics:** a staff-picks shelf. Each person's card in their colour has a handwritten note, a
  signature price tag, top-5 sleeves, genre tags, a decade strip and a taste-shape radar against the
  dashed shop average. Below the cards: shelf-divider head-to-heads, a wildcard bin, a year shelf and
  trivia stickers.
- **Responsive:** use container queries on `#viewport` / page containers (`container-type: inline-size`)
  rather than `@media`.
</design_direction>

<findings_index>
## Design Areas

| Area | Reference | Key Decision |
|------|-----------|--------------|
| Visual identity & theme | references/visual-identity-and-theme.md | Record-shop paper and ink, one colour per contributor and per year, Archivo/Fraunces/Space Mono, printed shadows |
| Sleeves & artwork | references/sleeves-and-artwork.md | Label-house mosaic: 16 Apple Music covers + vertical title spine + footer, drawn on Canvas 2D |
| Crate browsing (3D) | references/crate-browsing-3d.md | Three two-year crates, year dividers, newest first, records pull straight up |
| Session release page | references/session-release.md | On the turntable: SVG 1210 deck, cover as centre label, tonearm walks 31°→51°, running order by round, liner notes, sticky mobile bar |
| Crate → deck transition | references/crate-to-deck-transition.md | Gatefold on the page: the sleeve leaves WebGL at its projected rect, the gatefold waits for a click, the disc morphs to the platter (`<ViewTransition>`); ritual first, snappy (about 1.2s) after |
| Analytics & picker profiles | references/analytics-profiles.md | Staff picks shelf: per-person cards with radar vs shop average, shelf-divider head-to-head, year shelf, trivia stickers; exact stat formulas |

## Theme

The winning theme file is at `sources/themes/default.css` (night variant: `sources/themes/night.css`).

## Source Files

Original sketch HTML files are preserved in `sources/` for complete reference:
- `sources/001-sleeve-identity/`: the label house won (A); generative and zine lost
- `sources/002-browse-sessions/`: the 3D crate won (B); sleeve wall and discography lost
- `sources/003-crate-dig/`: the mosaic won (A); four openers and cover star lost. This is the most
  complete reference implementation.
- `sources/004-session-release/`: the turntable won (C); the Discogs page and gatefold lost. It holds
  `deckSVG()`, `roundPrompts()` and the repeats lookup.
- `sources/006-crate-to-deck/`: the gatefold on the page won (B); the 3D gatefold (A) and no gatefold
  (C, now the snappy path) lost. It holds `sleeveRect()`/`discRect()` projection, `flyTo()` FLIP with
  an arc, `waitForGatefold()` and the mode timings.
- `sources/005-analytics/`: the staff picks shelf won (A); the music paper and restyled charts lost,
  but C's radar was kept. It holds the genre clean-up, families, pair and wildcard maths, trivia and
  `radar()`.
- `sources/themes/`: theme CSS, `mosaic.js` (Canvas mosaic sleeve renderer), `sleeves.js` (SVG renderer), `wmt-data.js` (sample data and sleeve
  titles), `wmt-artwork.js` (artwork URLs)

## Implementation notes
- Add `artwork_url` (Apple artwork template) to `tracks` during import, and a short sleeve title to
  `sessions`.
- Public pages are prerendered for Netlify. The crate is a client component that loads lazily, with a
  flat, accessible fallback list.
- The session page reuses the repeats index and `roundPrompts()`. Compute both server-side once per
  import.
- The crate → deck transition needs the session route prefetched so the disc's `<ViewTransition name>`
  pairs with the platter. Remember which sessions have been opened (per user) for Auto.
- Analytics stats must keep matching `lib/similarity.ts` (pair blend 0.4/0.3/0.3; wildcard = 1 − cosine
  to the centroid).
</findings_index>

<metadata>
## Processed Sketches

- 001-sleeve-identity
- 002-browse-sessions
- 003-crate-dig
- 004-session-release
- 005-analytics
- 006-crate-to-deck
</metadata>
