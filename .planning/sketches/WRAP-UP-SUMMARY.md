# Sketch Wrap-Up Summary

**Date:** 2026-12-08
**Sketches processed:** 6 (001–003 in the first pass; 004–005 and then 006 appended)
**Design areas:** Visual identity & theme · Sleeves & artwork · Crate browsing (3D) · Session release page · Analytics & picker profiles · Crate → deck transition
**Skill output:** `./.claude/skills/sketch-findings-warwick-massive-tunage/`

## Included Sketches
| # | Name | Winner | Design Area |
|---|------|--------|-------------|
| 001 | sleeve-identity | A: Label house | Visual identity & theme; Sleeves & artwork |
| 002 | browse-sessions | B: 3D crate | Visual identity & theme; Crate browsing (3D) |
| 003 | crate-dig | A: Mosaic | Sleeves & artwork; Crate browsing (3D) |
| 004 | session-release | C: On the turntable (+ liner notes from B) | Session release page |
| 005 | analytics | A: Staff picks shelf (+ radar from C) | Analytics & picker profiles |
| 006 | crate-to-deck | B: Gatefold on the page (waits for a click) | Crate → deck transition |

## Excluded Sketches
| # | Name | Reason |
|---|------|--------|
| — | — | None excluded |

## Design Direction
The archive is a record collection. Each session is a release with its own sleeve; the sessions index
is a crate you dig through; opening a session takes the record through an on-page gatefold and onto the deck; and analytics is the shop's
staff-picks wall. Warm, printed record-shop styling (paper and ink, square corners, offset shadows)
replaces the generic dashboard look. three.js is used only for browsing, where flicking through
records is the experience.

## Key Decisions
- **Palette:**
  - paper `#efe7d8` and ink `#1c1a16`;
  - contributor colours: MW `#d9412b`, JG `#2747b0`, JS `#e3a512` (use ink text on it), IT `#1d8466`;
  - year colours run from 2021 cobalt through 2026 black.
- **Typography:** Archivo 900 for display; Archivo Narrow for labels; Fraunces italic for themes,
  artists and notes; Space Mono for catalogue numbers, dates and axes.
- **Sleeve:** label house with a 4×4 mosaic of Apple Music covers in picker-colour strips, the title
  down a vertical spine in the year's colour, and a footer with `WMT 0NN` and the pick order. Drawn on
  Canvas 2D.
- **Browse:** three side-by-side 3D crates of two years each, newest first, with year dividers.
  Records pull straight up to show the tracklist.
- **Session page:**
  - An SVG turntable after the SL-1210 (viewBox 750×560, platter at (314,270) r226) with the current
    cover as the centre label. The S-arm pivots at (600,150) and walks 31°→51° across the picks.
  - Stepping through is demo pacing only; Listen links out.
  - The running order is grouped by round, with prompts when the brief splits cleanly. Repeats show
    as "↻ also picked in WMT NNN". The liner notes have a drop cap in the year's colour.
  - Phones get a sticky now-playing bar.
- **Crate → deck:**
  - On first open (the ritual), the sleeve leaves WebGL at its projected screen rect, travels to the
    middle of a paper page and opens as the 004 gatefold.
  - The gatefold waits for a click ("Put it on the deck ▸", or Enter / Space). Then the disc rises
    and flies onto the platter, and the arm cues.
  - Repeat opens are snappy, about 1.2s with no gatefold. Reduced motion is a 200ms cross-fade.
  - For the build: a DOM overlay plus a shared `<ViewTransition name>` disc onto the session route.
- **Analytics:**
  - Staff cards (note, signature price tag, top-5 sleeves, genre tags, decade strip, taste-shape radar
    against the dashed shop average, stickers, "most likely to…").
  - A shelf-divider head-to-head with six pair rows and a wildcard bin, then the year shelf with
    trend lines, then a trivia sticker wall.
  - Stats match `lib/similarity.ts`: pair = 0.4 genre + 0.3 era + 0.3 artist cosine; wildcard =
    1 − cosine to the centroid.
- **Layout:** container queries on `#viewport` (`container-type: inline-size`), with breakpoints at
  640, 760 and 900/980.
- **Rejected:**
  - sleeves: generative and zine (001), four openers and cover star (003);
  - browse: sleeve wall and discography as the primary view (002), one long crate, side pulls;
  - session page: the Discogs release page as the main view, and the gatefold on every open (kept as
    a possible crate→session transition);
  - transition: the gatefold opened in 3D, a timed liner-notes pause, snappy under 1s;
  - analytics: the music paper as the main voice (kept as a copy source), and C's restyle on its own.
