# Sketch Wrap-Up Summary

**Date:** 2026-12-08
**Sketches processed:** 3
**Design areas:** Visual identity & theme · Sleeves & artwork · Crate browsing (3D)
**Skill output:** `./.claude/skills/sketch-findings-warwick-massive-tunage/`

## Included Sketches
| # | Name | Winner | Design Area |
|---|------|--------|-------------|
| 001 | sleeve-identity | A: Label house | Visual identity & theme; Sleeves & artwork |
| 002 | browse-sessions | B: 3D crate | Visual identity & theme; Crate browsing (3D) |
| 003 | crate-dig | A: Mosaic | Sleeves & artwork; Crate browsing (3D) |

## Excluded Sketches
| # | Name | Reason |
|---|------|--------|
| — | — | None excluded |

## Design Direction
The archive as a record collection: each session is a release with its own sleeve, and the sessions
index is a crate you dig through. Warm, printed record-shop styling (paper and ink, square corners,
offset shadows) replaces the generic dashboard look. three.js is used for browsing, where flicking
through records is the experience.

## Key Decisions
- **Palette:**
  - paper `#efe7d8` and ink `#1c1a16`;
  - contributor colours: MW `#d9412b`, JG `#2747b0`, JS `#e3a512` (use ink text on it), IT `#1d8466`;
  - year colours run from 2021 cobalt through 2026 black.
- **Typography:** Archivo 900 for display; Archivo Narrow for labels; Fraunces italic for themes and
  artists; Space Mono for catalogue numbers and dates.
- **Sleeve:**
  - Label house with a 4×4 mosaic of Apple Music covers, each with a strip in the picker's colour.
  - The title runs vertically down a year-coloured spine. The footer holds `WMT 0NN`, pick-order
    squares and the month and year.
  - Drawn on Canvas 2D with real fonts, and titles are fitted with `measureText`.
- **Browse:**
  - Three side-by-side 3D crates of two years each, newest first, with year dividers whose tabs stick up.
  - ↑/↓ flicks and ←/→ changes crate.
  - Records pull straight up and the camera tilts to follow. The tracklist panel has a cover per track.
- **Data needed for the build:** an artwork URL template on tracks (from the Apple import) and a short
  sleeve title on sessions.
- **Rejected:**
  - sleeves: generative and zine (001), four openers and cover star (003);
  - browse: sleeve wall and discography as the primary view (002), one long crate, pulling records out
    to the side.
