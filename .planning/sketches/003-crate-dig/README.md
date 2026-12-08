---
sketch: 003
name: crate-dig
question: "Three crates with year dividers — and how should real Apple Music artwork sit on a label-house sleeve?"
winner: "A — Mosaic"
tags: [browse, threejs, 3d, crate, artwork, label-house, dividers]
builds_on: [001-A label house, 002-B 3D crate]
---

# Sketch 003: Crate Dig

## Design Question
Builds on the winners of 001 (label house) and 002 (3D crate). The single crate becomes **three crates of
two years each** (2021–22, 2023–24, 2025–26) with a **record-shop divider** in front of each year. Which
way of bringing **real album artwork** into the label-house sleeve works best?

## How to View

    python3 -m http.server 8765 --directory .planning/sketches
    open http://127.0.0.1:8765/003-crate-dig/index.html

## Controls
↑ ↓ / scroll / vertical drag flick through a crate · ← → / horizontal swipe / arrow buttons change crate ·
year chips jump to that year's divider · "Latest" jumps to session 33 · click or Enter pulls a record out
(tracklist with each track's cover) · Esc puts it back. Clicking a neighbouring crate moves to it.

## Variants (sleeve treatment)
- **A: Mosaic.** All 16 picks as a 4×4 grid of album covers. Each tile has a strip in the colour of the
  person who picked it. The title runs vertically down a year-coloured spine, and a label-house footer
  holds the catalogue number and pick order. YouTube-only picks show as a "▶ YT" tile in the picker's colour.
- **B: Four openers.** The label-house sleeve with a big title, and each person's first pick fanned out
  like records on the counter, framed in that person's colour.
- **C: Cover star.** One album cover from the session, duotoned in the year's colour, with the label-house
  split title block and a "COVER: album — artist" credit.

## Notes
- Crates stack newest-first, the same as 002. Dividers have a year-coloured tab that pokes above the
  records. The divider's face shows the year, the session count and the catalogue range.
- Sleeves are drawn with canvas 2D, so the real web fonts now render in 3D. This fixes the system-font
  fallback in 002.
- The artwork comes from the public iTunes Lookup API (gb), with URLs saved in `themes/wmt-artwork.js`.
  489 of 501 tracks have art; the rest are YouTube-only or were removed from the catalogue.
  Production would store `artwork_url` on `tracks` during import (Apple catalog `attributes.artwork.url`).
