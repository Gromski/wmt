---
name: sketch-findings-warwick-massive-tunage
description: Validated design decisions, CSS and three.js patterns, and visual direction from sketch experiments (record-shop identity, label-house mosaic sleeves with Apple Music artwork, three-crate 3D dig with year dividers). Auto-loaded during UI implementation on warwick-massive-tunage.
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

Sketch sessions wrapped: 2026-12-08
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
</design_direction>

<findings_index>
## Design Areas

| Area | Reference | Key Decision |
|------|-----------|--------------|
| Visual identity & theme | references/visual-identity-and-theme.md | Record-shop paper and ink, one colour per contributor and per year, Archivo/Fraunces/Space Mono, printed shadows |
| Sleeves & artwork | references/sleeves-and-artwork.md | Label-house mosaic: 16 Apple Music covers + vertical title spine + footer, drawn on Canvas 2D |
| Crate browsing (3D) | references/crate-browsing-3d.md | Three two-year crates, year dividers, newest first, records pull straight up |

## Theme

The winning theme file is at `sources/themes/default.css` (night variant: `sources/themes/night.css`).

## Source Files

Original sketch HTML files are preserved in `sources/` for complete reference:
- `sources/001-sleeve-identity/`: the label house won (A); generative and zine lost
- `sources/002-browse-sessions/`: the 3D crate won (B); sleeve wall and discography lost
- `sources/003-crate-dig/`: the mosaic won (A); four openers and cover star lost. This is the most
  complete reference implementation.
- `sources/themes/`: theme CSS, `sleeves.js` (SVG renderer), `wmt-data.js` (sample data and sleeve
  titles), `wmt-artwork.js` (artwork URLs)

## Implementation notes
- Add `artwork_url` (Apple artwork template) to `tracks` during import, and a short sleeve title to
  `sessions`.
- Public pages are prerendered for Netlify. The crate is a client component that loads lazily, with a
  flat, accessible fallback list.
</findings_index>

<metadata>
## Processed Sketches

- 001-sleeve-identity
- 002-browse-sessions
- 003-crate-dig
</metadata>
