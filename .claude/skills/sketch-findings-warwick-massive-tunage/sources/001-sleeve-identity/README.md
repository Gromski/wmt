---
sketch: 001
name: sleeve-identity
question: "What does a session's sleeve look like — the identity every screen inherits?"
winner: "A — Label house"
tags: [identity, sleeve, typography, generative, colour]
---

# Sketch 001: Sleeve Identity

## Design Question
Every session becomes a "release" with its own sleeve. What should that sleeve look like so the
archive feels like a record collection rather than a generic dashboard?

All sleeves are generated from real data in `data/archive.db` (exported to
`../themes/wmt-data.js`): session number, hand-written sleeve title, date, pick order, and the
16 picks (contributor, duration, YouTube-only flag). No album artwork is used.

## How to View
Serve the sketches folder (fonts and data load over HTTP):

    python3 -m http.server 8765 --directory .planning/sketches
    open http://127.0.0.1:8765/001-sleeve-identity/index.html

Arrow keys or ‹ › step through sessions; click any sleeve in the grid to feature it.

## Variants
- **A: Label house** — typographic, colour by year, theme as headline, pick order as four coloured squares; three rotating layouts.
- **B: Generative record** — the 16 picks drawn as arcs on a record: ring = round, arc colour = who picked it, arc length = track length, faded = YouTube-only.
- **C: Zine / print** — spot colour, halftone, ransom-note title, rubber stamp with the session number, tape.

## What to Look For
- Which one feels like *your* archive, not just a music app?
- The 56px thumbnail row: which still reads when small (home page, analytics, links)?
- Does the sleeve say something about the music (B) or about the theme (A, C)? Would a hybrid work (e.g. A's type over B's record)?
- Try the night theme in the toolbar.
