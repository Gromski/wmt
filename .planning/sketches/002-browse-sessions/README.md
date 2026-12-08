---
sketch: 002
name: browse-sessions
question: "How should someone browse all 33 sessions — and does 3D earn its place?"
winner: "B — 3D crate"
tags: [browse, home, sessions, threejs, 3d, catalogue, search]
---

# Sketch 002: Browsing 33 Sessions

## Design Question
The sessions index is the core screen. How should 33 sessions be browsed so it feels like digging
through a record collection — and is a three.js 3D crate worth it compared with flat options?

## How to View

    python3 -m http.server 8765 --directory .planning/sketches
    open http://127.0.0.1:8765/002-browse-sessions/index.html

Use the toolbar's **Sleeves** picker to see every variant with each sleeve style from sketch 001.

## Variants
- **A: Sleeve wall** — Bandcamp-style grid, newest first. Hover slides the record out of its sleeve; click opens a release drawer (sleeve, theme, tracklist, play links). Search across songs/artists/genres dims non-matching sessions and highlights the matching tracks.
- **B: 3D crate** — three.js crate of 33 records. Scroll, drag or → / ← to flick; records in front lean forward like real crate-digging. Click the front record (or Enter) to pull it out, with the tracklist alongside. Year chips jump through the crate.
- **C: Discography** — Discogs-style table: catalogue number, sleeve thumbnail, title + theme, pick order, top genres, date. Sortable; rows expand to the tracklist; "Show picks by" filters each tracklist to one person.

## What to Look For
- Does the crate (B) feel like the music, or like a gimmick after the third flick? Is it fast enough to find a specific session?
- Wall (A) vs discography (C): browsing for pleasure vs finding things. Could the home page be A with C one click away?
- Search: does highlighting matches inside the tracklist help?
- Try on Phone width — the crate uses a wider camera; the table drops columns.

## Notes for the real build
- 3D would use `@react-three/fiber` in Next.js, loaded only on this route (client component, dynamic import) so other pages stay light. Textures should be pre-rendered sleeve PNGs (SVG-as-image can't use web fonts, which is why 3D sleeve type falls back to a system font here).
- The static Netlify site can ship all of this: data is baked at build time.
