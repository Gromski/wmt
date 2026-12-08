# Analytics & Picker Profiles ("Staff picks shelf")

## Design Decisions
- **Analytics as shop furniture.** The `/analytics` page used to be a stack of generic shadcn cards.
  It becomes a record shop's staff-picks wall. The winner (005-A) beat an editorial music paper (B,
  "The Tunage") and restyled hand-drawn charts (C), because it says who each person is before it shows
  any numbers.
- **The radar comes from C.** Each staff card gets a "Taste shape" genre spider chart in the person's
  colour, with the **shop average drawn dashed in ink**, so you can see straight away where someone
  departs from the group.
- **Page order:**
  1. **Shop sign:** "STAFF PICKS" in an ink block with an accent offset shadow, plus an italic
     strapline ("Four staff, N recommendations, N sessions since 2021. Ask at the counter.").
  2. **Staff cards:** a 2×2 grid, or a single 720px card when filtered to one person.
  3. **Shelf dividers (head-to-head):** the selected pair on the left; the six pairs and the wildcard
     bin on the right.
  4. **Year shelf:** one column per year with a divider tab in the year's colour, then a trend line per
     person.
  5. **Bargain bin trivia:** a wall of stickers.
- **Staff card anatomy:**
  - **Header:** a block in the person's colour with "STAFF PICK · NAME", then "{First} recommends", and
    a rotated **price tag** showing their signature (top) genre.
  - **Round stickers** pinned to the right edge, at most 3. They're conditional: REPEATS when there are
    3 or more, OLDEST IN SHOP, LONGEST PICK, #1 WILDCARD, NEW RELEASES, LEAD-OFFS, and SESSIONS n/N.
  - **Note:** handwritten-style Fraunces italic on paper with a 5px left border in the person's colour,
    rotated −0.4°. The voice is written by hand, but the **bold numbers come from the data**.
  - **"Top of {name}'s pile":** real Apple Music sleeves for their top 5 artists, each with a ×count
    and a 4px strip in the person's colour. On phones, show 3.
  - **"Filed under":** genre shelf tags. The top one is filled in the person's colour.
  - **Shape row:** the Taste-shape radar beside the "Which decade they shop in" strip (1940s–2020s
    bars). It stacks on phones.
  - **"Most likely to…"** line, then a mono footer: picks · artists · minutes · year span.
- **The head-to-head is a shelf divider.** "If you like [select] try [select]" (both choosers are
  inline selects). Below it:
  - a big overlap %, with "n of 6";
  - genre / era / artists bars;
  - a "bridge" sentence: X brings more {family}, Y brings more {family}, and they meet at N artists;
  - the shared artists as small sleeves.

  The divider tab is split into both people's colours.
- **Pair list:** six clickable rows (chips · meter · %), sorted by score; the selected row is inverted.
  Under it, the **wildcard bin** (dashed border) ranks the four from "← the wildcard" to
  "← centre of gravity".
- **Year shelf:** each person's slot in a year column has a spine in their colour, their top genre
  family (italic), "n picks · avg '87" and 4–5 tiny covers. Below the shelf, one line per person:
  "{Name} is getting newer / digging further back / holding steady: '84 → '91". A change of less than
  3 years counts as steady.
- **Trivia stickers:** cards slightly rotated (±1.2°) with a dot in the person's colour, a big number,
  a headline and a wry italic line. They straighten and lift on hover, and clicking one opens that
  session. Everything is computed; only the joke text is templated.
- **"Show" filter chips** in the top bar narrow every section to one person.

## Stats (port these exactly; they match `lib/similarity.ts`)
- **Genre clean-up:**
  - Lowercase and trim, then alias (`hip-hop/rap`→`hip-hop`, `r&b/soul`/`rnb`→`r&b`,
    `singer/songwriter`→`singer-songwriter`, `alternative`→`alternative rock`,
    `psychedelic`→`psychedelic rock`, `punk rock`→`punk`, …).
  - Drop junk tags: `80s 70s 60s british "united kingdom" worldwide "female vocalists" all 11` and
    tool artefacts.
- **8 genre families** (plus Other) for the radar, hatching and over-time views:
  - Soul & funk
  - Rock
  - Electronic
  - Hip-hop
  - Jazz
  - Pop & new wave
  - Folk & blues
  - Reggae & world

  The full genre→family map is `FAMS` in `sources/005-analytics/index.html`.
- **Pair overlap** = 0.4 × cos(genre proportions) + 0.3 × cos(decade proportions) +
  0.3 × cos(artist counts).
- **"Where they part":** compare the two people's family shares; x's largest positive difference is
  what x brings more of, and y's is the most negative.
- **Wildcard** = 1 − cos(person vector, group centroid). The person vector is 0.5 × genre share plus
  0.5 × decade share, keyed `g:` / `d:`; the centroid is the mean of the four vectors.
- **Repeats:** match on normalised title + artist (NFKD, accents stripped, `(...)`/`[...]` removed,
  non-alphanumerics collapsed) across more than one session.
- **Radar scale:** each axis is family share ÷ the **maximum share across all four people**, so the
  four cards can be compared directly. The dashed average is the mean of the four shares on that same
  scale.
- **Trivia computed:**
  - most-replayed song;
  - encore count (self-repeats);
  - two different songs with the same title in one session;
  - the only cross-person repeat;
  - longest and shortest pick;
  - total time on the most-repeated song;
  - oldest record;
  - widest year span in a session;
  - artists all four have picked;
  - fresh releases (≤1 year old when played);
  - attendance;
  - share of artists that appear only once;
  - genres only one person has touched;
  - longest session runtime;
  - longest gap between sessions;
  - lead-offs (who picked first).

## CSS Patterns
```css
/* Person scope: every card/row/chip sets --c (spot ink) and --on (text on it) */
.p-MW { --c: var(--ink-mw); --on: #f3ecdf; }
.p-JG { --c: var(--ink-jg); --on: #f3ecdf; }
.p-JS { --c: var(--ink-js); --on: #1c1a16; }   /* yellow takes ink text */
.p-IT { --c: var(--ink-it); --on: #f3ecdf; }

.shop-sign h1 { font: 900 clamp(34px, 6cqi, 72px)/.9 var(--font-display); text-transform: uppercase; letter-spacing: -2px; background: var(--color-text); color: var(--color-bg); padding: 10px 16px 6px; box-shadow: 6px 6px 0 var(--color-accent); }
.staff { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px; }
.card { background: var(--color-surface); border: 2px solid var(--color-text); box-shadow: 6px 6px 0 var(--color-text); position: relative; }
.card-top { background: var(--c); color: var(--on); padding: 12px 16px 10px; display: flex; justify-content: space-between; border-bottom: 2px solid var(--color-text); }
.tag-price { background: var(--color-surface); border: 1.5px solid var(--color-text); padding: 5px 10px 5px 18px; font: 800 12px var(--font-display); position: relative; transform: rotate(3deg); }
.tag-price::before { content: ""; position: absolute; left: 6px; top: 50%; width: 6px; height: 6px; margin-top: -3px; border-radius: 50%; border: 1.5px solid var(--color-text); } /* string hole */
.note { font: italic 18px/1.4 var(--font-serif); transform: rotate(-.4deg); padding: 10px 12px; background: var(--color-bg); border-left: 5px solid var(--c); }
.stickers { position: absolute; right: -10px; top: 64px; display: flex; flex-direction: column; gap: 6px; align-items: end; }
.stk { width: 74px; height: 74px; border-radius: 50%; display: grid; place-items: center; font: 900 15px/1 var(--font-display); border: 2px solid var(--color-text); background: var(--color-accent); color: #f3ecdf; transform: rotate(var(--r, -8deg)); box-shadow: 2px 2px 0 var(--color-text); }
.slv .frame { box-shadow: 3px 3px 0 var(--color-text); border: 1.5px solid var(--color-text); position: relative; }
.slv .frame::after { content: ""; position: absolute; inset: auto 0 0 0; height: 4px; background: var(--c); }
.slv:hover { transform: translateY(-3px) rotate(-1.5deg); }
.stag { font: 700 12px var(--font-display); border: 1.5px solid var(--color-text); padding: 3px 8px 3px 16px; position: relative; }
.stag.sig { background: var(--c); color: var(--on); }
.shape-row { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 14px; align-items: end; }

/* Shelf divider with a tab */
.divider { background: var(--color-surface-2); border: 2px solid var(--color-text); padding: 30px 18px 16px; position: relative; margin-top: 26px; box-shadow: 6px 6px 0 var(--color-text); }
.divider .tab { position: absolute; top: -30px; left: 18px; height: 30px; border: 2px solid var(--color-text); border-bottom: 0; display: flex; }
.pairrow:hover { transform: translateX(3px); box-shadow: -3px 3px 0 var(--color-text); }
.pairrow.on { background: var(--color-text); color: var(--color-bg); }
.wbin { border: 2px dashed var(--color-text); padding: 14px 16px; background: var(--color-surface); }

/* Year shelf */
.yshelf { display: grid; grid-template-columns: repeat(6, minmax(150px, 1fr)); overflow-x: auto; border-bottom: 10px solid var(--color-surface-2); box-shadow: 0 6px 0 var(--color-text); padding-top: 26px; }
.ycol { border-left: 1.5px solid var(--color-text); padding: 0 8px 10px; position: relative; }
.ytab { position: absolute; top: -26px; left: 8px; padding: 4px 10px; font: 900 14px var(--font-display); border: 2px solid var(--color-text); border-bottom: 0; }
.yspine { display: grid; grid-template-columns: 8px 1fr; gap: 8px; }
.yspine > i { background: var(--c); }

/* Trivia wall */
.wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 18px; }
.tri { background: var(--color-surface); border: 2px solid var(--color-text); padding: 12px 14px; position: relative; transform: rotate(var(--r, 0deg)); transition: transform .15s, box-shadow .15s; }
.tri:hover { transform: rotate(0) translateY(-3px); box-shadow: 5px 5px 0 var(--color-text); }

@container (max-width: 980px) { .staff, .dividers { grid-template-columns: 1fr; } }
@container (max-width: 640px) { .shape-row { grid-template-columns: 1fr; } .sleeves .slv:nth-child(n+4) { display: none; } }
```

## Radar (SVG)
`viewBox="-34 0 328 236"`, centre (130,118), radius 78, with the 8 family axes starting at 12 o'clock.
Grid rings at 0.33, 0.66 and 1 are dashed in muted ink; axis labels are Space Mono 8.5px (the first
word of the family name). Layers, bottom to top:
1. the dashed ink polygon for the shop average (`stroke-dasharray="4 3"`, opacity .55);
2. the person's polygon filled with `--c` at .28;
3. a 2.5px `--c` stroke;
4. a thin ink double-stroke at .6;
5. 2.6px ink vertex dots.

The sketch's hand-drawn wobble (`roughPoly`, seeded per person so it's stable between renders) is
optional. If you port to the shadcn/Recharts `RadarChart`, keep the two series (average dashed, person
filled) and the shared max scale.

## HTML Structures
```html
<!-- numbers below are placeholders; the real ones come from the data -->
<article class="card p-JS">
  <div class="card-top"><div><div class="sp">STAFF PICK · JON SLADE</div><h2>Jon recommends</h2></div>
    <div class="tag-price"><small>SIGNATURE</small>funk</div></div>
  <div class="stickers"><div class="stk y" style="--r:-9deg">5×<small>REPEATS</small></div>…</div>
  <div class="card-body with-st">            <!-- padding-right: 76px clears the stickers -->
    <p class="note">Funk and classic rock, no apologies… <b>3</b>…</p>
    <div><div class="lab">Top of Jon's pile</div><div class="sleeves"><!-- 5 × .slv --></div></div>
    <div><div class="lab">Filed under</div><div class="tags"><span class="stag sig">funk<i>14</i></span>…</div></div>
    <div class="shape-row"><div class="shape"><!-- radar svg --></div><div class="era-col"><!-- decade bars --></div></div>
    <div class="likely"><b>MOST LIKELY TO…</b><em>say "I've played this before, but…"</em></div>
    <div class="foot">60 picks · 48 artists · 312 min · 1968–2024</div>
  </div>
</article>
```

## What to Avoid
- **Generic dashboard cards** (the current page). They're the problem this sketch was solving.
- **B's music-paper voice as the main view.** It's charming, but it needs a lot of handwritten copy to
  stay fresh as sessions arrive. Its headline numbers, "Needle drops" trivia and boxing-poster "tale of
  the tape" remain available as copy sources.
- **C's restyle on its own.** Hand-drawn strokes alone don't carry the identity. Only the radar was
  kept.
- **Scaling each radar to its own max.** That makes the cards incomparable; use the shared max.
- **Hatching or white text on JS's chrome yellow.** Use ink on yellow and check both themes.
- **Inventing facts in the notes.** The prose can be handwritten, but every number in it must come
  from the data.

## Origin
Synthesized from sketches: 005 (winner A, with the radar from C)
Source files available in: sources/005-analytics/
