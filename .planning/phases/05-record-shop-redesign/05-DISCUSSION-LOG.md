# Phase 5: Record-shop redesign - Discussion Log

> **Audit trail only.** Do not use this as input to planning, research or execution agents.
> Decisions are captured in CONTEXT.md. This log keeps the alternatives that were considered.

**Date:** 2026-12-08
**Phase:** 05-record-shop-redesign
**Areas discussed:** Delivery order, Sleeves & artwork data, Open visual calls, Crate & old views

---

## Delivery order

| Question | Options | Selected |
|----------|---------|----------|
| First shippable slice | Theme + sleeves / Session turntable first / Analytics wall first | Theme + sleeves |
| Order after that | Deck → crate → transition → wall / Crate → deck → transition → wall / Wall in parallel | Crate → deck → transition → wall |
| Cutover | Replace in place / Behind a toggle / Preview branch only | Replace in place |
| 3D crate + ritual | Must-have / Crate must, ritual stretch / Both stretch | Must-have |

**Notes:** The user put the crate ahead of the deck. The recommended order was the deck first.

---

## Sleeves & artwork data

| Question | Options | Selected |
|----------|---------|----------|
| Sleeve title source | Seed + edit in admin / Seed only / Always derive from theme | Always derive from theme |
| Derive rule (follow-up: themes avg 100 chars, max 469) | Smart rule / Lead text truncated / Seed + edit after all | Smart rule |
| Artwork into DB | Import + backfill / Full re-import | Import + backfill |
| Sleeve rendering | Live canvas, cached / Pre-render at build / You decide | Live canvas, cached |
| Image host | Hotlink Apple CDN / Copy to our storage | Hotlink Apple CDN |

**Notes:** "Always derive" overrides the UI-SPEC's `sleeve_title` column.

---

## Open visual calls

| Question | Options | Selected |
|----------|---------|----------|
| Narrow label weight | 700 as sketched / 400 as spec | 700 as sketched |
| Day contrast MW/IT | Darken MW + IT / Darken for text only / Ink text instead | Darken MW + IT |
| Night destructive | Distinct red / Leave it | Distinct red |
| "Spin" / "Latest" copy | Keep them / Make them explicit | Keep them |

---

## Crate & old views

| Question | Options | Selected |
|----------|---------|----------|
| Phone default | 3D crate everywhere / Grid on phones | 3D crate everywhere |
| `/sessions` views | Crate, grid, table, timeline / Crate + grid only / Crate, grid, table | All four |
| Old analytics components | Retire into staff wall / Keep a raw-numbers section | Retire |
| three.js source | npm, lazy chunk / You decide | npm, lazy chunk |

---

## Claude's Discretion

- The cut points in the derive rule for long themes with no numbering.
- The night destructive colour value.
- How the sleeve cache is structured.
- How the backfill is triggered.

## Deferred Ideas

None.
