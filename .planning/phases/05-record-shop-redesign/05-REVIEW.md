---
phase: 05-record-shop-redesign
reviewed: 2026-12-09T00:00:00Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - app/analytics/page.tsx
  - app/api/apple-token/route.ts
  - app/api/import/route.ts
  - app/sessions/[sessionNumber]/page.tsx
  - components/ArchiveClient.tsx
  - components/crate/CrateView.tsx
  - components/crate/TracklistPanel.tsx
  - components/crate/crate-scene.ts
  - components/deck/DeckClient.tsx
  - components/deck/MobileBar.tsx
  - components/transition/FlightOverlay.tsx
  - components/transition/Gatefold.tsx
  - components/ui/button.tsx
  - components/ui/input.tsx
  - components/ui/select.tsx
  - components/ui/toggle.tsx
  - lib/disposer.test.ts
  - lib/disposer.ts
  - lib/flight-lifecycle.test.ts
  - lib/flight-lifecycle.ts
  - lib/focus-ring.test.ts
  - lib/import-body.test.ts
  - lib/import-body.ts
  - lib/sleeve-layout.test.ts
  - lib/sleeve-layout.ts
  - lib/staff-card.test.ts
  - lib/staff-card.ts
  - lib/transition-mode.test.ts
  - lib/transition-mode.ts
findings:
  critical: 0
  warning: 1
  info: 3
  total: 4
status: issues_found
---

# Phase 5: Code Review Report (incremental re-review, gap-closure plans 05-15..05-19)

**Reviewed:** 2026-12-09
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

This is an incremental re-review of everything changed since `5f9709f`. I read the full diff (`git diff 5f9709f HEAD`) for each file and the full current text of the new `lib/` modules. I also ran `npx tsc --noEmit`, which was clean, and ran all seven new or extended `lib/*.test.ts` harnesses under `npx tsx`, which all passed.

**All nine targeted findings are resolved (CR-01, CR-02, WR-01..WR-07, IN-02).** I found no new critical issues. There is one new warning, a regression-shaped edge case in the WR-04 fix, and three info items. The deferred IN-01, IN-03, IN-04 and IN-05 are unchanged and are not re-raised.

Necessity assessment was not performed: `necessity-review.md` was not loaded for this run, so no `necessity:` count is emitted.

## Resolution of previous findings

| ID | Status | Evidence |
|----|--------|----------|
| CR-01 | **Resolved** | `outline-none` is gone from all four primitives (`components/ui/button.tsx:8`, `input.tsx:13`, `select.tsx:46`, `toggle.tsx:12`), so the global `:focus-visible` outline in `app/globals.css:194-197` (`@layer base`) is no longer overridden. A repo-wide grep finds `outline-none` only in three places. `Gatefold.tsx:489` is the allow-listed dialog container with `tabIndex=-1`. `CrateView.tsx:354` and `CrateChrome.tsx:21` pair it with a `focus-visible:ring-*`. `CrateChrome.tsx:68` is the skip link, which has its own border and shadow. `lib/focus-ring.test.ts` now locks this in: it checks the global rule, the four primitives, and a repo-wide scan for a bare reset without a ring. It passes. |
| CR-02 | **Resolved** | `components/deck/MobileBar.tsx:134-145` renders the Listen `<a>` (`target=_blank`, `rel="noopener noreferrer"`, `aria-label`, 44px `BTN`). Its href comes only from `listen.href`, and `DeckClient.tsx:388` passes `track.listen`, which is the `listenLink()` output from `app/sessions/[sessionNumber]/page.tsx:152`. The grid template gains a sixth column when `listen` is set (`MobileBar.tsx:49-53`). The progress line is `absolute`, so it is not a grid cell and the column count is right. See IN-07 for a width squeeze on very narrow containers. |
| WR-01 | **Resolved** | `lib/flight-lifecycle.ts:46-86` holds the single abandon timer. Each timer is bound to a flight id, and its callback is a no-op once `currentId !== id` (line 55). `begin()` clears any prior timer (line 66). `CrateView.tsx:130-148` creates the controller, `CrateView.tsx:233-239` makes `abandonRef` reset only the matching flight with `setFlight(f => f?.id === id ? null : f)`, and `cancelRitual` goes through `end(id)` (lines 258-266). The duplicate `FlightOverlay` 5s `giveUp` and its `onDone` prop are removed. Its absence leaves the timer armed in `begin()` for snappy and reduced flights, and re-armed on `navigationStarted`. A ritual arms nothing until continue. The unmount cleanup (`CrateView.tsx:148`) disposes the timer. |
| WR-02 | **Resolved** | `lib/disposer.ts` is a LIFO registry that survives throwing cleanups. `crate-scene.ts:185-196` wraps `assembleScene` so a mid-build throw runs `cleanup.run()` before rethrowing. Sleeve subscriptions (line 485), `lamp.shadow.dispose()` (line 399), listeners, the ResizeObserver, and the geometry, material and texture sets are all registered with the disposer. `handle.dispose()` (lines 682-698) uses the same path, and `createCrateScene`'s catch still frees the renderer and its context (lines 161-169). The `disposed` flag is set on the failure path too, so late sleeve repaints no-op. See IN-08 for the discarded cleanup errors. |
| WR-03 | **Resolved** | Two read boundaries now enforce the mzstatic allow-list. `lib/sleeve-layout.ts:82-86` (`buildSleeveSession`) covers the crate scene, sleeve canvas and cache, TracklistPanel, Gatefold, FlightOverlay/FlightDisc and the cover prefetch. Both `sessions/page.tsx:123` and the session page go through it. `app/sessions/[sessionNumber]/page.tsx:143-148` covers the `DeckTrack` list used by Deck, NowPlaying, RunningOrder and MobileBar. I grepped every `artworkUrl(` consumer. Each is fed from one of these two paths, from `StaffCard`/`HeadToHead`/`YearShelf` (which already validated), or from the import path. `sleeve-layout.test.ts` adds assertions for it. The stale "already allow-listed" comment in `TracklistPanel.tsx:12-16` now points at the real boundary. |
| WR-04 | **Resolved, with a caveat (see WR-08)** | `lib/staff-card.ts:100-121` (`decadeAxis`) derives the bounds from the data: `min(1940, earliest)` to `max(2020, latest)`. `app/analytics/page.tsx:134` uses it, so a pre-1940 pick is now charted, counted in the `aria-label`, and no longer reads as "No era data yet". `staff-card.test.ts` covers it. The same unbounded derivation creates a new edge case, WR-08. |
| WR-05 | **Resolved** | `ArchiveClient.tsx:150-160` derives `crateKey` from the sorted session numbers of `filtered`, and `:261-265` passes it as `key` to `CrateView`. A changed set remounts on a fresh `<canvas>`. Within a mount, `CrateView.tsx:84-88` freezes `model` in `useState`, so a new `sessions` array identity can no longer re-run the scene effect (`[model]`, line 300) on a force-lost canvas. The `.sort()` runs on a fresh array from `.map()`, so `filtered` is not mutated. See the frozen-model note for the trade-off. |
| WR-06 | **Resolved** | `app/sessions/[sessionNumber]/page.tsx:159-163` calls `notFound()` when the filtered `tracks` is empty, so `DeckClient` never sees `tracks[0] === undefined` or `(index + 1) / 0`. |
| WR-07 | **Resolved** | `app/api/import/route.ts:221-236` reads `request.text()` inside try/catch and hands it to `lib/import-body.ts` `parseImportBody`. That function returns 400-shaped results for invalid JSON, non-object or array bodies, a non-string or empty token, a token over 8192 characters, and any character outside printable ASCII `0x21-0x7E`. The last check is a header-injection guard. The route emits only the fixed error strings from the parser. `import-body.test.ts` covers these cases and passes. |
| IN-02 | **Resolved** | `app/api/apple-token/route.ts:19-28` sets `Cache-Control: no-store` on the token response and returns a fixed `"Token generation failed"` on the 500 path, logging the detail server-side. The admin gating above it is unchanged. |

### Deferred (unchanged, not re-raised)

- **IN-01** (sleeve cache never retries or refreshes) is deferred. The change did not worsen it. WR-05's frozen `model` adds one more way for stale content to persist, but only until remount (see the frozen-model note).
- **IN-03** (newline replace is inconsistent) is deferred. `ArchiveClient.tsx:141,297` is unchanged by the diff, which only adds `crateKey`.
- **IN-04** (liner-note trailing ellipsis) is deferred. `LinerNotes.tsx` is not in this change set.
- **IN-05** (hidden record still raycast-pickable, wheel and touch scroll trap, radar `aria-label`, faux bold, stale `--disc-fly-ms`) is deferred. `Gatefold.tsx:232-236` and `FlightOverlay.tsx:101-104` still set `--disc-fly-ms` without resetting it. That is unchanged, and now reads from the shared table.

## Warnings

### WR-08: `decadeAxis` lets one bad release year balloon every staff card's decade strip

**File:** `lib/staff-card.ts:105-120` (consumed at `app/analytics/page.tsx:134`, rendered at `components/analytics/StaffCard.tsx:93-118`)

**Issue:**
- The new axis lowers its first decade to whatever the earliest year in the data is, with no sanity floor. `release_year` is an unvalidated integer parsed from `Number(releaseDate.slice(0, 4)) || null` (`lib/apple-catalog-match.ts:333`, and the equivalent in `app/api/import/route.ts:442-444`). A catalogue entry with a placeholder date such as `0001-...`, or an override typo, gives `releaseYear = 1`.
- The axis then runs from `0` to `2020`, which is about 203 columns. The same axis is shared by all four cards. Each strip is `flex-1` columns at `gap-1`, so the bars collapse to sub-pixel width. Each strip also emits about 200 label `<span>`s, and every card in `/analytics` becomes unreadable, not just that person's.
- Before this change, a bad low year was clipped at 1940 and only dropped that one pick. The fix trades one silent data drop for a global layout failure from one bad row.
- `staff-card.test.ts` probes 1899 but not an implausible year.

**Fix:** bound the derived lower edge, and keep the "earlier" picks visible some other way:
```ts
// lib/staff-card.ts decadeAxis
const MIN_PLAUSIBLE_YEAR = 1900;
...
if (y === null || !Number.isFinite(y) || y < MIN_PLAUSIBLE_YEAR) continue;
```
Ideally also reject such years at write time. Alternatively, fold any pick below the floor into one leading "earlier" bucket. Add a test with `releaseYear = 1` and `0`.

## Info

### IN-06: Decade tick labels are ambiguous once the axis extends below 1900

**File:** `components/analytics/StaffCard.tsx:112-116`

**Issue:** The tick label is `'{d.slice(2)}`. With `decadeAxis` now able to start before 1900, 1890 and 1990 both read `'90`, and 1900 and 2000 both read `'00`. The `title` and `aria-label` carry the full decade, so the failure is visual only, but it is a direct consequence of the WR-04 fix.

**Fix:** Show a 4-digit label for any decade outside the 1900s and 2000s, or add a century marker. This disappears if WR-08's floor is applied at 1900.

### IN-07: Six-column mobile bar squeezes the title column on very narrow containers

**File:** `components/deck/MobileBar.tsx:49-53`

**Issue:** With a Listen link the grid is `44px 1fr auto auto auto auto`. Previous (44px min), Spin or Pause (about 56-60px with `px-2`), Next (44px) and Listen (44px) plus the 44px cover, five 8px gaps and 20px of padding total about 296px. On a 320px container the title and byline column gets about 24px, and about 64px at 360px, so `truncate` shows almost nothing of the current track's identity. The Listen link, which fixes CR-02, is the reason. I derived this from the class values and did not render it.

**Fix:** Drop `min-w-[44px]` padding on the three text-free controls, or move the Listen link below the title row. Alternatively, put the title on its own row above the controls under about 360px.

### IN-08: `Disposer.run()` errors are discarded on both teardown paths

**File:** `components/crate/crate-scene.ts:188-191, 693`; `lib/disposer.ts:36-45`

**Issue:** `run()` collects every error a cleanup throws and returns them. Both callers (`buildScene`'s catch and `handle.dispose()`) ignore the return value. A failing `geometry.dispose()` or a removed-listener error vanishes silently, so a leak that is now reported to nobody is hard to diagnose. Behaviour is otherwise correct: one throwing cleanup no longer stops the rest.

**Fix:** Log them in dev at least, for example `for (const e of cleanup.run()) console.error("[crate-scene] cleanup failed", e);`.

### Note (no severity): Frozen crate model means same-numbered sessions never pick up new content within a mount

**File:** `components/crate/CrateView.tsx:84-88`; `components/ArchiveClient.tsx:150-160`

**Issue:** `crateKey` is the session-number set only, and `model` is frozen with `useState`. Updated artwork, theme or liner data for the same sessions (for example, after a local backfill plus `router.refresh()`) does not reach the crate until the set changes or the page reloads. That is the correct trade-off for WR-05, since the alternative was a rebuild onto a dead canvas, but it should be a conscious one. It overlaps the deferred IN-01.

**Fix:** None required. If it matters, fold a cheap content signature into `crateKey` (for example the sleeve artwork count per session) so a content change remounts on a fresh canvas.

---

_Reviewed: 2026-12-09_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
