---
sketch: 005
name: analytics
question: "How should “who each person is as a picker” look in the record-shop style?"
winner: "A — Staff picks shelf (+ spider charts from C)"
tags: [analytics, profiles, head-to-head, trivia, over-time, charts]
builds_on: [record-shop theme, 003-A mosaic artwork, 004 container-query skeleton]
---

# Sketch 005: Analytics, Record-Shop Style

## Design Question
The current `/analytics` page is a stack of generic shadcn cards. It shows a radar, bars and a heatmap
per person. How should the same stats, plus trivia and change over time, look in the record-shop
identity? Should it be shop furniture, an editorial music paper, or the existing charts reskinned?

## How to View

    python3 -m http.server 8765 --directory .planning/sketches
    open http://127.0.0.1:8765/005-analytics/index.html

The **Show** chips in the top bar filter every variant to one person. The toolbar (bottom right)
switches between day and night themes and has a Phone preview.

## Variants
- **A: Staff picks shelf.**
  - Each person gets a staff card in their colour. It has a handwritten-style note (Fraunces italic),
    a "signature" price tag, real sleeves for their top 5 artists, genre shelf tags, a decade strip,
    round trivia stickers and a "most likely to…" line.
  - The head-to-head is a shelf divider: "If you like [Jon] try [Iwan]". It shows overlap, a
    genre/era/artist breakdown, where the two differ, and the artists they share, as sleeves.
  - The six pairs are listed as rows you can click, next to a "wildcard bin".
  - A year shelf has year-coloured divider tabs. Each person's slot shows their top genre family, their
    average release year and a few covers, with a one-line trend for each person.
  - The trivia appears as a wall of stickers.
- **B: Music paper ("The Tunage").**
  - A masthead, a strip of headline numbers, and a "Who's the wildcard?" feature in three columns
    with a drop cap, ranking bars and a pull quote.
  - A "Needle drops" trivia column.
  - The line-up has four profile columns with nicknames.
  - The WMT chart is a Top 10 of artists, with tabs for each person and columns for picks, sessions
    ("weeks on chart") and first entry.
  - A boxing-poster head-to-head lets you choose both corners and shows a "tale of the tape" with the
    winner of each row underlined.
  - "Taste over time" shows small multiples: hatched genre-family columns for each year, with the
    average release year under each.
- **C: Restyled charts.** This keeps the current page's structure: the group overview (a heatmap you
  can click to see a pair's details, and the wildcard bars), taste profiles (radar, era bars, top
  artists), Wrapped cards, and two new sections, Over time and Trivia. Every chart is hand-drawn SVG
  with seeded wobbly ink strokes, hatching in the contributor's colour, and Space Mono axes. It is the
  cheapest to build: port the drawing style onto the Recharts or shadcn components.

## Stats (computed client-side from `WMT_SESSIONS`)
- **Genres** are lowercased and aliased (for example, `rnb`→`r&b`). Junk tags such as `80s`,
  `british` and `female vocalists` are dropped. Genres are grouped into 8 families for the radar,
  hatching and over-time views.
- **Pair overlap** = 0.4 × cosine of genre proportions + 0.3 × cosine of decade proportions
  + 0.3 × cosine of artist counts.
- **Wildcard** = 1 − cosine(person's profile, group centroid), where the profile is 0.5 genre share
  plus 0.5 decade share. This matches `lib/similarity.ts`.
- **Repeats** are matched on normalised title and artist (lowercased, with bracketed text removed),
  the same way as sketch 004.

## What to Look For
- Which one tells you most quickly who Mark, Jack, Jon and Iwan are as pickers?
- Does A's shop furniture make the stats feel more fun, or does it hide the comparisons?
- Is B's editorial voice something the real app could keep fresh as new sessions arrive? (The copy
  is templated from the data, but the nicknames and notes are hand-written.)
- Is C "good enough" once it's reskinned? Do the hand-drawn strokes carry the identity?
- Which head-to-head works best: the divider, the boxing poster or the clickable heatmap?
- Check the hatching on Jon's yellow in the over-time charts, in both themes.

## Outcome
**Winner: A, Staff picks shelf**, with the genre spider chart brought over from C. Each staff card now
has a "Taste shape" radar in the person's colour. The shop average is drawn dashed in ink, so you can
see at a glance where someone departs from the group. It sits beside the "Which decade they shop in"
strip and stacks below it on phones. B's headline and trivia copy and C's charts stay available as
sources for the build.
