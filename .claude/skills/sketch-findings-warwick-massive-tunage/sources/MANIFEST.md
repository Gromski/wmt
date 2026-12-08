# Sketch Manifest

## Design Direction
Bring the archive to life as a **record collection**: each session is a *release* with its own sleeve,
and the archive is something you dig through. Warm, printed and tactile (record shop) with a dash of
zine energy, rather than a generic dashboard. Collector-grade catalogue details (catalogue numbers,
credits, tracklists) sit alongside sleeve-as-identity. 3D (three.js) is welcome only where it earns its
place, judged side by side against flat options. Sleeves started generated from the group's own data; 003 adds real Apple Music album art inside the
label-house frame.

## Reference Points
- Record label sleeves (house styles where the cover is the identity)
- Discogs / Bandcamp (catalogue browsing, grids of covers, release metadata)

## Shared Assets
- `themes/default.css` — "Shop (day)": paper, ink, four contributor spot inks (MW vermilion, JG cobalt, JS chrome yellow, IT bottle green)
- `themes/night.css` — "Shop (night)"
- `themes/wmt-data.js` — real data from `data/archive.db` + hand-written sleeve titles
- `themes/wmt-artwork.js` — album artwork URLs (iTunes Lookup, gb) keyed session-position
- `themes/mosaic.js` — shared mosaic sleeve renderer (003 winner), Canvas 2D
- `themes/sleeves.js` — generative sleeve renderer (label / generative / zine)
- `themes/toolbar.js` — theme, sleeve style, viewport, annotate

## Sketches

| # | Name | Design Question | Winner | Tags |
|---|------|----------------|--------|------|
| 001 | sleeve-identity | What does a session's sleeve look like? | A: Label house | identity, sleeve, typography, generative |
| 002 | browse-sessions | How to browse 33 sessions; does 3D earn it? | B: 3D crate | browse, threejs, catalogue, search |
| 003 | crate-dig | Three crates + year dividers; how real artwork sits on label-house sleeves | A: Mosaic | browse, threejs, crate, artwork, dividers |
| 004 | session-release | What should opening a single session feel like? | C: On the turntable | session, release, tracklist, gatefold, turntable |
| 005 | analytics | How should "who each person is as a picker" look in the record-shop style? | A: Staff picks shelf (+ spider charts) | analytics, profiles, head-to-head, trivia, over-time |
| 006 | crate-to-deck | Does the gatefold earn a place between the crate and the deck; where does 3D hand over to the page? | B: Gatefold on the page (click to continue) | transition, gatefold, threejs, view-transition, motion |
