---
phase: 05-record-shop-redesign
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 7
files_reviewed_list:
  - components/crate/CrateChrome.tsx
  - components/crate/CrateView.tsx
  - components/crate/crate-scene.ts
  - components/ui/chart.tsx
  - lib/crate-framing.ts
  - lib/crate-framing.test.ts
  - lib/focus-ring.test.ts
findings:
  critical: 0
  warning: 3
  info: 9
  total: 12
status: issues_found
---

# Phase 5: Code Review Report (incremental re-review, gap-closure plans 05-20 and 05-21)

**Reviewed:** 2026-12-09
**Depth:** standard
**Files Reviewed:** 7
**Status:** issues_found

## Summary

This is an incremental re-review of the changes since `5522bac`. I read the full diff for the seven files and the whole of `lib/crate-framing.ts` and its test. I also ran `npx tsc --noEmit`, which was clean, and ran `lib/crate-framing.test.ts` and `lib/focus-ring.test.ts` under `npx tsx`, which both pass. I re-derived the camera basis and perspective projection in `pulledSleeveRect` by hand, checked the `applyFraming` and `pullFraming` offset signs against three's `setViewOffset` convention, and checked the `readPulledInsets` geometry (`offsetTop` plus `offsetHeight` with the nav's `-m-1 p-1`). All of that is correct, and I found no critical issues.

**05-20 (focus outlines):** the plan is delivered. The faint rings and resets are gone from the crate canvas, the chips and the skip link. The crate frame now draws the canvas outline through `has-[canvas:focus-visible]`. The nav padding (`-m-1 p-1`) holds the 2px outline at 2px offset below `sm`, where the scroller clips on both axes. The `chart.tsx` resets are removed. The guard test is stricter and token-based. See WR-10 for a hole its allowlist leaves open.

**05-21 (pulled-record framing):** the maths is sound and the scene wiring is correct. The pose constants are single-sourced and the flight origin is projected through the framed camera. One real gap remains, WR-09: below 600px the framing is disabled, but the tracklist panel still covers most of the canvas, so the pulled sleeve is fully hidden.

**Carried forward unchanged:** WR-08, IN-01, IN-03 through IN-08 and the frozen-model note. None of their source files appear in the 05-20 or 05-21 diff (`git diff 5522bac HEAD --name-only`, excluding `.planning`, lists only the seven files above). IN-08 stays open and has moved to new line numbers because `crate-scene.ts` grew.

Necessity assessment was not performed: `necessity-review.md` was not loaded for this run, so no `necessity:` count is emitted.

## Disposition of previous findings

| ID | Status | Note |
|----|--------|------|
| CR-01, CR-02 | Resolved (earlier review) | Unchanged. 05-20 strengthens the CR-01 guard test. |
| WR-01 to WR-07, IN-02 | Resolved (earlier review) | Unchanged. |
| WR-08 | Open | `lib/staff-card.ts` not touched. |
| IN-01 | Open (deferred) | Unchanged. |
| IN-03, IN-04, IN-05 | Open (deferred) | Unchanged. |
| IN-06, IN-07, IN-08 | Open | Unchanged; IN-08 line numbers updated. |
| Frozen-model note | Open (no severity) | `CrateView.tsx` changes do not touch the frozen `model`. |

## Warnings

### WR-08: `decadeAxis` lets one bad release year balloon every staff card's decade strip

**Status:** Open (carried forward, unchanged)

**File:** `lib/staff-card.ts:100-111` (consumed at `app/analytics/page.tsx:134`, rendered at `components/analytics/StaffCard.tsx:93-118`)

**Issue:**
- The axis lowers its first decade to the earliest year in the data, with no sanity floor. `release_year` is an unvalidated integer parsed from `Number(releaseDate.slice(0, 4)) || null` (`lib/apple-catalog-match.ts:333`, and the equivalent in `app/api/import/route.ts:442-444`). A placeholder date such as `0001-...`, or an override typo, gives `releaseYear = 1`.
- The axis then runs from `0` to `2020`, about 203 columns. The axis is shared by all four cards, so every card in `/analytics` becomes unreadable, not just that person's. Each strip also emits about 200 label spans.
- Before the WR-04 fix, a bad low year was clipped at 1940 and dropped only that one pick.
- `staff-card.test.ts` probes 1899 but not an implausible year.

**Fix:** Bound the derived lower edge, and keep the "earlier" picks visible some other way:
```ts
// lib/staff-card.ts decadeAxis
const MIN_PLAUSIBLE_YEAR = 1900;
...
if (y === null || !Number.isFinite(y) || y < MIN_PLAUSIBLE_YEAR) continue;
```
Ideally also reject such years at write time. Alternatively, fold any pick below the floor into one leading "earlier" bucket. Add a test with `releaseYear = 1` and `0`.

### WR-09: Below 600px the pulled sleeve is completely hidden under the tracklist panel (the G-05-9 defect survives)

**Status:** New

**File:** `lib/crate-framing.ts:32-33, 203`; `components/crate/TracklistPanel.tsx:38` (panel width); `lib/crate-framing.test.ts:116-128` (pins the behaviour)

**Issue:**
- `pullFraming` returns `IDENTITY_FRAMING` for every canvas narrower than `PHONE_MAX_WIDTH` (600). The tracklist panel has no responsive variant: it is `absolute top-0 right-0 bottom-0 w-[min(380px,88%)]` at every width.
- I ran `pulledSleeveRect` against those panel widths. At 450x560 the unframed sleeve spans x 123..327 while the panel starts at x 70. At 500x400 the sleeve spans 177..323 and the panel starts at 120. At 323x560 the sleeve spans 60..263 and the panel starts at 39. In all three, the lifted record is entirely under the panel, so a user in a narrow desktop window, a split-view tablet or a phone pulls a record and sees no record.
- The 600 threshold is borrowed from the fov breakpoint (`fovFor`), not derived from where the panel overlaps. A 599px canvas is hidden and a 600px canvas is framed, with nothing in between.
- The test deliberately asserts `IDENTITY_FRAMING` for 323, 450 and 599 as "keeps today's behaviour". That pins the defect instead of covering it.
- If this is an accepted limit because phones have a separate mobile flow, the code and the plan summary should say so. Nothing in `CrateView` or `TracklistPanel` handles narrow canvases differently.

**Fix:** Pick one of:
- Make the panel a bottom sheet below `sm` and give `pullFraming` a bottom inset (`bottom: aside.offsetHeight`) so the sleeve is framed in the space above it. `readPulledInsets` already has the `bottom` slot.
- Drop the phone gate and let the existing `freeW <= 0` / `freeH <= 0` guards decide. Be aware that at 323px a right-hand panel leaves 23px free (zoom about 0.11), so this alone is not enough without a layout change.
- Whichever route is chosen, replace the (e) assertions with ones that check the sleeve clears the panel.

### WR-10: The `SelectItem` allowlist entry leaves the only focus indicator at about 1.3:1 contrast

**Status:** New

**File:** `lib/focus-ring.test.ts:39-45`; `components/ui/select.tsx:119`; `app/globals.css:90-91, 155-156`

**Issue:**
- The test header says the global outline is the only indicator and "there is no ring exemption". The new allowlist then exempts `outline-hidden` on `SelectItem` on the grounds that the item highlights with `focus:bg-accent`. That replaces the 2px solid `--ring` outline with a background shift.
- The shift is `--accent #e4d9c4` on `--popover #f8f3e9` in light mode, about 1.3:1. In dark mode it is `#382e25` on `#2a231d`, about 1.2:1. `focus:text-accent-foreground` resolves to the same ink as the unfocused text, so there is no second cue. This is well under the 3:1 a non-text focus indicator needs (WCAG 1.4.11, and the 2.4.7 intent behind the UI-SPEC rule).
- Radix does move DOM focus between items with the arrow keys, so a keyboard user's position in an open Select is a barely visible tint.
- This is the same class of defect CR-01 fixed for the primitives. The allowlist entry hides it from the guard.

**Fix:** Drop `outline-hidden` from `SelectItem` and let the global `:focus-visible` outline apply. If an outline inside the popover clips, use an inset rule on the item, for example `focus-visible:outline-offset-[-2px]`, which the test would then need to permit explicitly. Otherwise raise the highlight contrast and document the 3:1 measurement in the allowlist `reason`. Remove the allowlist entry either way.

## Info

### IN-01: Sleeve cache never retries or refreshes

**Status:** Open (deferred, carried forward). Unchanged. The frozen-model note below adds one more way for stale content to persist until remount.

### IN-03: Newline replace is inconsistent

**Status:** Open (deferred, carried forward). `components/ArchiveClient.tsx:141,297` is unchanged.

### IN-04: Liner-note trailing ellipsis

**Status:** Open (deferred, carried forward). `LinerNotes.tsx` is not in this change set.

### IN-05: Hidden record still raycast-pickable, wheel and touch scroll trap, radar `aria-label`, faux bold, stale `--disc-fly-ms`

**Status:** Open (deferred, carried forward). `Gatefold.tsx` and `FlightOverlay.tsx` still set `--disc-fly-ms` without resetting it. Not touched by 05-20 or 05-21.

### IN-06: Decade tick labels are ambiguous once the axis extends below 1900

**Status:** Open (carried forward, unchanged)

**File:** `components/analytics/StaffCard.tsx:112-116`

**Issue:** The tick label is `'{d.slice(2)}`. With `decadeAxis` able to start before 1900, 1890 and 1990 both read `'90`, and 1900 and 2000 both read `'00`. The `title` and `aria-label` carry the full decade, so the failure is visual only.

**Fix:** Show a 4-digit label for any decade outside the 1900s and 2000s, or add a century marker. This disappears if the WR-08 floor is applied at 1900.

### IN-07: Six-column mobile bar squeezes the title column on very narrow containers

**Status:** Open (carried forward, unchanged)

**File:** `components/deck/MobileBar.tsx:49-53`

**Issue:** With a Listen link the grid is `44px 1fr auto auto auto auto`. The five fixed controls, five 8px gaps and 20px of padding total about 296px, so a 320px container leaves about 24px for the title and byline. This was derived from class values and not rendered.

**Fix:** Drop the `min-w-[44px]` padding on the text-free controls, move the Listen link below the title row, or put the title on its own row under about 360px.

### IN-08: `Disposer.run()` errors are discarded on both teardown paths

**Status:** Open (carried forward; line numbers updated)

**File:** `components/crate/crate-scene.ts:201, 756`; `lib/disposer.ts:36-45`

**Issue:** `run()` collects every error a cleanup throws and returns them. Both callers (`createCrateScene`'s catch at line 201 and `handle.dispose()` at line 756) ignore the return value. A failing `geometry.dispose()` or a removed-listener error vanishes silently, so a leak is reported to nobody.

**Fix:** Log them in dev at least, for example `for (const e of cleanup.run()) console.error("[crate-scene] cleanup failed", e);`.

### IN-09: Pulled framing is coupled to a bare `querySelector("aside")` and only samples the DOM on pull and resize

**Status:** New

**File:** `components/crate/CrateView.tsx:48-59`; `components/crate/crate-scene.ts:589-607, 703, 939-951`

**Issue:**
- `readPulledInsets` finds the panel with `container.querySelector("aside")` and the nav by `aria-label` text. A second `aside` earlier in the container, or a rename of the nav label, would not error. It would silently return `right: 0` or `top: 0`, and the sleeve would be framed under the panel again, with no failing test. `crate-framing.test.ts` exercises only the pure maths, never the DOM probe. `CrateView.tsx:196` uses the same style of selector.
- `retarget()` runs only inside `pull()` and `resize()`. The `ResizeObserver` watches the canvas. If the nav re-wraps while a record is pulled (a web font landing late, as the new comment in `pull()` itself notes) without a canvas resize, the top inset goes stale until the next pull. The failure is minor: a few pixels of vertical offset.

**Fix:** Give both elements stable `data-crate-panel` and `data-crate-nav` hooks (or pass refs down), and query by those. Add a short test or dev assertion that logs when the panel is not found. Optionally observe the nav and aside with the existing `ResizeObserver` so a re-wrap retargets.

### IN-10: `crate-framing.test.ts` source guard is a magic-number grep that will flag unrelated literals

**Status:** New

**File:** `lib/crate-framing.test.ts:185-192`

**Issue:** Check (h) scans every non-comment line of `crate-scene.ts` with `/8\.2|1\.9|0\.15 - k|position\.y = 1\.1|.../`. `8\.2` and `1\.9` are unanchored, so any future colour, light or timing constant containing those digits (`18.2`, `11.9`, `0.18.25`) fails the test with a misleading "pose literal left" message. The guard also cannot see pose numbers written in a different shape, such as `1.1 + y`. It trades real protection for a brittle string match.

**Fix:** Anchor the patterns with word boundaries (`(?<![\d.])8\.2(?![\d])`), or drop the literal scan and assert only the positive facts the test already makes (the lib import, the `setViewOffset(` call, no local `lean` or `GAP`).

### Note (no severity): Frozen crate model means same-numbered sessions never pick up new content within a mount

**Status:** Open (carried forward, unchanged)

**File:** `components/crate/CrateView.tsx:84-88`; `components/ArchiveClient.tsx:150-160`

`crateKey` is the session-number set only, and `model` is frozen with `useState`. Updated artwork, theme or liner data for the same sessions does not reach the crate until the set changes or the page reloads. This is the correct trade-off for WR-05 but should be a conscious one. It overlaps the deferred IN-01. If it matters, fold a cheap content signature into `crateKey`.

---

_Reviewed: 2026-12-09_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
