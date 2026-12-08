---
phase: 05-record-shop-redesign
reviewed: 2026-12-08T00:00:00Z
depth: standard
files_reviewed: 95
files_reviewed_list:
  - app/analytics/page.tsx
  - app/api/import/route.ts
  - app/dashboard/page.tsx
  - app/error.tsx
  - app/globals.css
  - app/layout.tsx
  - app/not-found.tsx
  - app/sessions/[sessionNumber]/page.tsx
  - app/sessions/page.tsx
  - app/sign-in/page.tsx
  - components/analytics/HeadToHead.tsx
  - components/analytics/ShowFilter.tsx
  - components/analytics/StaffCard.tsx
  - components/analytics/TasteRadar.tsx
  - components/analytics/TriviaWall.tsx
  - components/analytics/WildcardBin.tsx
  - components/analytics/YearShelf.tsx
  - components/AppleLinkOverridesCard.tsx
  - components/ArchiveClient.tsx
  - components/AttributionErrorCard.tsx
  - components/ContributorChip.tsx
  - components/crate/crate-scene.ts
  - components/crate/CrateChrome.tsx
  - components/crate/CrateView.tsx
  - components/crate/TracklistPanel.tsx
  - components/deck/Deck.tsx
  - components/deck/DeckClient.tsx
  - components/deck/LinerNotes.tsx
  - components/deck/MobileBar.tsx
  - components/deck/NowPlaying.tsx
  - components/deck/RunningOrder.tsx
  - components/GlobalHeader.tsx
  - components/Masthead.tsx
  - components/SessionCard.tsx
  - components/SessionDateTable.tsx
  - components/SessionTimeline.tsx
  - components/shelf/ShelfView.tsx
  - components/sleeve/sleeve-cache.ts
  - components/sleeve/SleeveCanvas.tsx
  - components/ThemeToggle.tsx
  - components/transition/FlightDisc.tsx
  - components/transition/FlightOverlay.tsx
  - components/transition/Gatefold.tsx
  - components/ui/alert.tsx
  - components/ui/avatar.tsx
  - components/ui/badge.tsx
  - components/ui/button.tsx
  - components/ui/card.tsx
  - components/ui/input.tsx
  - components/ui/select.tsx
  - components/ui/skeleton.tsx
  - components/ui/sonner.tsx
  - components/ui/table.tsx
  - components/ui/toggle-group.tsx
  - components/ui/toggle.tsx
  - db/schema.ts
  - lib/apple-catalog-match.test.ts
  - lib/apple-catalog-match.ts
  - lib/apple-music-client.ts
  - lib/artwork-backfill.test.ts
  - lib/artwork-backfill.ts
  - lib/artwork.test.ts
  - lib/artwork.ts
  - lib/contrast.test.ts
  - lib/contributor-colors.ts
  - lib/crate-labels.test.ts
  - lib/crate-labels.ts
  - lib/crates.test.ts
  - lib/crates.ts
  - lib/duration.test.ts
  - lib/duration.ts
  - lib/genre-families.test.ts
  - lib/genre-families.ts
  - lib/release.test.ts
  - lib/release.ts
  - lib/shelf-stats.test.ts
  - lib/shelf-stats.ts
  - lib/similarity.test.ts
  - lib/similarity.ts
  - lib/sleeve-layout.test.ts
  - lib/sleeve-layout.ts
  - lib/sleeve-title.test.ts
  - lib/sleeve-title.ts
  - lib/staff-card.test.ts
  - lib/staff-card.ts
  - lib/strapline.test.ts
  - lib/strapline.ts
  - lib/transition-mode.test.ts
  - lib/transition-mode.ts
  - lib/wall-data.ts
  - lib/year-colors.test.ts
  - lib/year-colors.ts
  - next.config.ts
  - scripts/backfill-artwork.ts
  - types/react-canary.d.ts
findings:
  critical: 2
  warning: 7
  info: 5
  total: 14
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-08
**Depth:** standard
**Files Reviewed:** 95
**Status:** issues_found

## Summary

All 95 listed files were opened or diffed against `688033e`. Test files were read only for reliability, not for style. Lines cited are in the current tree.

The security surface held up. These checks came out clean:

- **Listen links:** `lib/release.ts` `listenLink()` accepts numeric Apple ids and https YouTube hosts only, with no userinfo, and uses the normalised `u.href`. Every outbound `<a>` uses `rel="noopener noreferrer"`.
- **XSS:** there is no `dangerouslySetInnerHTML` or `innerHTML` in scope. All DB text is rendered as React text.
- **Gating:** `/api/import` and `/api/apple-token` both do a server-side session check and an admin role check. `/dashboard` is gated in `proxy.ts` (cookie presence) and again in the page (full session and role).
- **Apple token:** the developer token is only returned to an admin from `/api/apple-token`. MusicKit needs it in the browser, so that is by design. The user token is only forwarded server-side.
- **localStorage:** `lib/transition-mode.ts` is correctly hardened. It guards a throwing storage, invalid JSON and non-arrays, keeps integers only, and caps at 500.
- **Artwork host check:** `isAppleArtworkTemplate` resists userinfo and backslash host tricks.

Two real defects ship in the shared UI and the deck:

- **CR-01:** the shared Button, Input, Select and Toggle primitives lost every keyboard focus indicator.
- **CR-02:** phone users have no way to reach a Listen link on the deck.

The remaining findings are three.js and transition lifecycle races and leaks, one data-boundary inconsistency, and one silent data drop on the analytics page.

Necessity assessment was not performed: `necessity-review.md` was not loaded for this run, so no `necessity:` count is emitted.

## Critical Issues

### CR-01: Shared Button / Input / Select / Toggle have no visible keyboard focus indicator (a11y regression)

**File:** `components/ui/button.tsx:8`, `components/ui/input.tsx:13`, `components/ui/select.tsx:46`, `components/ui/toggle.tsx:12` (toggle-group inherits it)

**Issue:**
- Phase 5 removed `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50` from these primitives, as `git diff` on button.tsx shows. Each still carries the Tailwind v4 `outline-none` utility (`outline-style: none`).
- The replacement indicator is `:focus-visible { outline: 2px solid var(--ring) }` in `app/globals.css:194-197`. It sits inside `@layer base`, and the `outline-none` utility is in the later `utilities` layer, so the utility wins.
- Net result: the `Button`, `Input`, `SelectTrigger` and `Toggle`/`ToggleGroupItem` primitives show no focus indicator. They back the site header Sign in/out, the theme toggle, "Open this record", "Put it back", the view toggle, the Show chips, the head-to-head selects and the search box. This fails WCAG 2.4.7.
- `sign-in/page.tsx` comments "Focus uses the global 2px outline". That is true only for its raw `<input>`s, which have no `outline-none`. The shared primitives were missed.
- Components that kept their own ring are fine: `CrateChrome` `CHIP`, the crate `<canvas>`, the Gatefold cue and the notes section.

**Fix:** drop `outline-none` from the four primitives so the global outline applies, or restore an explicit ring:
```tsx
// button.tsx / input.tsx / select.tsx / toggle.tsx base classes
"... focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ..."
```
Remove `outline-none` or keep it only alongside that `focus-visible:outline-*` utility.

### CR-02: Listen link is unreachable on phone-width viewports

**File:** `components/deck/NowPlaying.tsx:118-130`, `components/deck/MobileBar.tsx:40-124`

**Issue:**
- In `NowPlaying`, the `{controls}` and the validated "Listen on Apple Music / YouTube" `<a>` both sit in a div with `@max-[641px]:hidden`.
- `MobileBar` is the replacement under 641px. It renders previous, spin/pause and next only, with no Listen link.
- `RunningOrder` rows only call `onSelect`. So on a narrow container there is no outbound link anywhere on the session deck.
- Outbound playback is the app's only audio path ("Link out to streaming platforms") and the comment calls it "the only outbound playback path". It is silently lost on phones, the form factor the sticky bar targets.

**Fix:** pass `track.listen` into `MobileBar` and render a 44px link there:
```tsx
{track.listen && (
  <a href={track.listen.href} target="_blank" rel="noopener noreferrer"
     aria-label={track.listen.label} className={BTN}>
    <span aria-hidden="true">↗</span>
  </a>
)}
```
Add a column to the grid template. The link must keep coming from `listenLink()`, never a raw URL.

## Warnings

### WR-01: Stale abandon timer can kill a later flight (CrateView)

**File:** `components/crate/CrateView.tsx:126-128, 210-228, 233-237`

**Issue:**
- `navigationStarted` arms `abandonTimer` (6 s).
- `abandonFlight` and `cancelRitual` call `setFlight(null)` and `clearArrival()` but never clear `abandonTimer`.
- `FlightOverlay` also has its own 5 s `giveUp` that calls `onDone`, which is `abandonFlight`. A route that is slow or never changes therefore abandons flight A at 5 s, while A's 6 s CrateView timer is still armed.
- If the visitor starts flight B in that window, the A timer fires and runs `clearArrival()` and `setFlight(null)`. That wipes B's arrival hand-off and tears down B mid-flight, so the disc morph never lands cleanly.

**Fix:** clear the timer in the two callbacks that reset the flight:
```tsx
const abandonFlight = useCallback(() => {
  window.clearTimeout(abandonTimer.current);
  clearArrival();
  setFlight(null);
}, []);
// same line at the top of cancelRitual
```
Also drop one of the two redundant timers (`FlightOverlay` `ABANDON_MS` and `CrateView` `ABANDON_MS`).

### WR-02: A failed scene build leaks sleeve subscriptions, textures and geometry

**File:** `components/crate/crate-scene.ts:161-169, 446-453`

**Issue:**
- `buildScene` pushes `subscribeSleeve(...)` unsubscribers and tracks geometries, materials and textures as it goes.
- If it throws partway (the deliberate `yearColors()` throw lands inside the crate loop at lines 477-491; also canvas or WebGL errors), `createCrateScene`'s catch only calls `renderer.dispose()` and `renderer.forceContextLoss()` and rethrows.
- The module-level `subscribers` map in `sleeve-cache.ts` keeps each closure forever. Every closure retains its `CanvasTexture` and sets `needsUpdate` on it for the life of the tab, and `disposed` is a local that is never set.
- CrateView routes the failure to the grid, and each retry leaks a full set. Geometries, materials and textures are never disposed.

**Fix:** hoist the cleanup so the failure path runs it. For example, have `buildScene` wrap its body in try/catch and run the same disposal block as `dispose()` (unsubscribers, geometry/material/texture disposal, `lamp.shadow.dispose()`) before rethrowing. Or make `dispose` reachable from the catch.

### WR-03: Artwork templates are not allow-list-validated on the deck, crate and sleeve read path

**File:** `lib/sleeve-layout.ts:75`, `app/sessions/[sessionNumber]/page.tsx:142`, `components/deck/Deck.tsx:219`, `components/crate/TracklistPanel.tsx:77`, `components/sleeve/sleeve-cache.ts:251`

**Issue:**
- The mzstatic allow-list (`isAppleArtworkTemplate`) is enforced when writing (import, backfill) and at read time only in `StaffCard`, `YearShelf` and `HeadToHead`.
- The deck, running order, mobile bar, now-playing, tracklist panel, flight disc, gatefold and canvas painter all trust `tracks.artwork_url` straight from the DB, via `buildSleeveSession` `artwork: t.artworkUrl` and the DeckTrack mapping.
- Comments in `TracklistPanel` and `FlightDisc` claim "templates that passed the mzstatic allow-list (T-05-27)" as if enforced here.
- Any non-validated value in the column (manual edit, older import, a future writer) becomes an arbitrary-origin `<img>`, SVG `<image>` and canvas image fetch. These are third-party requests that leak visitor IP and referrer, and a tracking vector. There is no CSP `img-src` backstop either.

**Fix:** validate once at the boundary, in both pages that build tracks:
```ts
import { extractArtworkTemplate } from "@/lib/artwork";
artwork: t.artworkUrl ? extractArtworkTemplate({ url: t.artworkUrl }) : null,
```
Apply it in `buildSleeveSession` and the session page's `artworkUrl:` field, so every consumer gets the same guarantee.

### WR-04: Decade axis on /analytics hard-codes 1940 as the floor, silently dropping earlier picks

**File:** `app/analytics/page.tsx:134-144`, `components/analytics/StaffCard.tsx:78-90`

**Issue:**
- `decades` is built from `1940` up to the dynamic last decade, but `decadeStarts` and `facts.decadeCounts` are unbounded below.
- A 1920s or 1930s pick is counted in `decadeMax`, which skews bar scale, but it is not in `decades`. `DecadeStrip` sums over `decades` only, so that pick disappears from both the bars and the `aria-label`.
- A person whose only pre-1940 pick is old can show "No era data yet" while having era data.
- The archive is of curated music with no stated lower bound.

**Fix:** derive the lower bound from the data, mirroring `lastDecade`:
```ts
const firstDecade = Math.min(1940, ...decadeStarts);
for (let d = firstDecade; d <= lastDecade; d += 10) decades.push(String(d));
```
Alternatively, add an "earlier" bucket.

### WR-05: Scene rebuild on the same `<canvas>` after `forceContextLoss()`

**File:** `components/crate/CrateView.tsx:239-300`, `components/crate/crate-scene.ts:675-677`

**Issue:**
- The scene effect depends on `[model]`, and `model` depends on the `sessions` prop identity. When it changes (for example a `router.refresh()` or new RSC payload), cleanup calls `dispose()`, which does `renderer.dispose()` plus `renderer.forceContextLoss()`. The effect then re-runs `createCrateScene` on the same canvas element.
- `getContext` on a canvas whose context was force-lost returns the lost context, so the new `WebGLRenderer` is born dead or throws. The visitor is dumped to the grid with the "couldn't start" notice for no real WebGL failure.
- StrictMode's double effect is safe only because the dynamic `import()` is async and `disposed` short-circuits before a scene exists. That is accidental.
- On rebuild, `sel`, `panelNumber`, `ready` and a pulled record are not reset, so React state and the new scene disagree.

**Fix:** key the canvas by model, `<canvas key={modelKey} ...>`, or remount the whole CrateView on session-set change. Alternatively skip `forceContextLoss()` when the canvas will be reused, or memoise `model` on the sorted session-number list rather than array identity.

### WR-06: Deck crashes for a session with no track rows

**File:** `app/sessions/[sessionNumber]/page.tsx:132-151`, `components/deck/DeckClient.tsx:225-229`

**Issue:**
- `rows` is a left join. A session with zero `session_tracks` yields one row with null `position`, which the page filters out, so `tracks = []`. `rows.length === 0` only guards a missing session.
- `DeckClient` then reads `track = tracks[index] ?? tracks[0]` (undefined) and dereferences `track.artworkUrl`, a TypeError. `(index + 1) / n` is also NaN.
- With `dynamicParams = false` the page is prerendered at build, so the failure surfaces as a build or route error.
- `app/api/import/route.ts` and the dashboard both allow an attributed or failed-fetch session with an empty track list.

**Fix:** `if (tracks.length === 0) notFound();` in the page after building `tracks`, or have `DeckClient` render an "empty record" state.

### WR-07: `/api/import` parses the request body unguarded

**File:** `app/api/import/route.ts:22-27 (POST handler)`

**Issue:**
- `await request.json()` throws on an empty or malformed body, returning an unhandled 500 instead of a 400.
- `musicUserToken` is only truthiness-checked, so a non-string (number, object) is passed straight into the `Music-User-Token` header path.
- This is behind admin gating, so exposure is low, but a malformed client call is the realistic trigger.

**Fix:**
```ts
let body: unknown;
try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
const musicUserToken = (body as { musicUserToken?: unknown })?.musicUserToken;
if (typeof musicUserToken !== "string" || musicUserToken === "") {
  return Response.json({ error: "Missing musicUserToken" }, { status: 400 });
}
```

## Info

### IN-01: Sleeve image cache never retries and never refreshes

**File:** `components/sleeve/sleeve-cache.ts:93-120, 385-427`

A failed cover load is stored as `"failed"` for the tab's lifetime, so one transient network error keeps a picker-colour tile until reload. The per-session canvas cache is keyed by `sessionNumber` only, so changed session data (new artwork after a backfill plus `router.refresh()`) never repaints. Consider evicting `"failed"` entries after a delay and keying the entry on a content hash.

### IN-02: `apple-token` route could set `Cache-Control: no-store` and avoid echoing internals

**File:** `app/api/apple-token/route.ts:15-24`

The JWT response has no explicit `Cache-Control: no-store`. The route is dynamic because of `headers()`, but the explicit header is cheap defence. The 500 path returns `err.message` verbatim, which can name missing env keys. Return a fixed string to admins and log the detail server-side.

### IN-03: Newline replace is inconsistent

**File:** `components/SessionCard.tsx:48`, `components/SessionTimeline.tsx:78`, `components/ArchiveClient.tsx:141,297`, `components/sleeve/SleeveCanvas.tsx:81`

These use `title.replace("\n", " ")`, which replaces the first newline only. Others use `/\n/g` or `flatTitle()`. Titles today contain at most one newline, so no bug yet. Use `flatTitle()` everywhere for one source of truth.

### IN-04: Liner-note artists line always ends with an ellipsis

**File:** `components/deck/LinerNotes.tsx:61`

The template `…${line.artists.join(", ")}…` is wrong in two ways:
- It always appends `…`, even when the picker has 1-3 artists and nothing was cut. The first three distinct artists is a hard cap in `linerNoteLines`, so it should only trail when truncated.
- A picker with no artists renders ` · 0 min · …`.

Carry a `truncated` flag from `linerNoteLines`, or append the ellipsis only when more artists exist.

### IN-05: Misc minor items

- `components/crate/crate-scene.ts:744`: `setRecordHidden` only sets `mesh.visible`, but `Raycaster` ignores `visible`. A hidden (in-flight) record is still pickable by clicks on the canvas under the pointer-events-none `FlightOverlay`. The `openRecord` `flight` guard prevents a second open, but selection can still change.
- `components/crate/crate-scene.ts:756-776`: the native wheel listener calls `preventDefault()` for every wheel event, and the canvas is `touch-none`. Over a 72vh-tall canvas this traps page scroll for wheel and touch users (their only way past it is to start outside the canvas). Keyboard and the chip controls compensate, but consider letting vertical page scroll through when the crate is already at its end.
- `components/analytics/TasteRadar.tsx:99`: the radar's `aria-label` ("Taste shape: ...") does not name the person. It reads fine inside a staff card but is ambiguous out of context.
- `app/layout.tsx:16-27`: Space Mono and Archivo Narrow load a single weight, but `font-bold` is applied to `font-mono` in several places (Gatefold, RunningOrder, TasteRadar). Browsers will synthesise a faux bold.
- `components/transition/FlightOverlay.tsx:129-132`, `components/transition/Gatefold.tsx:234-237`: `--disc-fly-ms` is set on `<html>` and never reset. It is harmless because the CSS fallback is 700ms and every flight sets it again, but a stale `0ms` from a reduced-motion run lingers until the next flight.

---

_Reviewed: 2026-12-08_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
