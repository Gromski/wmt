---
phase: 05
review: 05-REVIEW.md
titles: json
findings:
  - id: WR-08
    severity: warning
    disposition: open
    title: "`decadeAxis` lets one bad release year balloon every staff card's decade strip"
  - id: WR-09
    severity: warning
    disposition: open
    title: "Below 600px the pulled sleeve is completely hidden under the tracklist panel (the G-05-9 defect survives)"
  - id: WR-10
    severity: warning
    disposition: open
    title: "The `SelectItem` allowlist entry leaves the only focus indicator at about 1.3:1 contrast"
  - id: IN-01
    severity: info
    disposition: deferred
    title: "Sleeve cache never retries or refreshes"
  - id: IN-03
    severity: info
    disposition: deferred
    title: "Newline replace is inconsistent"
  - id: IN-04
    severity: info
    disposition: deferred
    title: "Liner-note trailing ellipsis"
  - id: IN-05
    severity: info
    disposition: deferred
    title: "Hidden record still raycast-pickable, wheel and touch scroll trap, radar `aria-label`, faux bold, stale `--disc-fly-ms`"
  - id: IN-06
    severity: info
    disposition: open
    title: "Decade tick labels are ambiguous once the axis extends below 1900"
  - id: IN-07
    severity: info
    disposition: open
    title: "Six-column mobile bar squeezes the title column on very narrow containers"
  - id: IN-08
    severity: info
    disposition: open
    title: "`Disposer.run()` errors are discarded on both teardown paths"
  - id: IN-09
    severity: info
    disposition: open
    title: "Pulled framing is coupled to a bare `querySelector(\"aside\")` and only samples the DOM on pull and resize"
  - id: IN-10
    severity: info
    disposition: open
    title: "`crate-framing.test.ts` source guard is a magic-number grep that will flag unrelated literals"
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Shared Button / Input / Select / Toggle have no visible keyboard focus indicator (a11y regression)"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "Listen link is unreachable on phone-width viewports"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "Stale abandon timer can kill a later flight (CrateView)"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "A failed scene build leaks sleeve subscriptions, textures and geometry"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "Artwork templates are not allow-list-validated on the deck, crate and sleeve read path"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "Decade axis on /analytics hard-codes 1940 as the floor, silently dropping earlier picks"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "Scene rebuild on the same `<canvas>` after `forceContextLoss()`"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "Deck crashes for a session with no track rows"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "`/api/import` parses the request body unguarded"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "`apple-token` route could set `Cache-Control: no-store` and avoid echoing internals"
open: 11
total: 22
recorded: 2026-12-09T16:56:17.959Z
---

# Phase 05: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-08 | warning | open | - |
| WR-09 | warning | open | - |
| WR-10 | warning | open | - |
| IN-01 | info | deferred | Deferred (05-19): static site; a failed cover already falls back to the picker tile; stale sleeves only follow a local admin backfill before reload |
| IN-03 | info | deferred | Deferred (05-19): no defect today; derived titles carry at most one forced break, so first-newline replace gives the same text |
| IN-04 | info | deferred | Deferred (05-19): the trailing ellipsis follows sketch 004's liner style; truncation-aware wording is a UI-review copy call |
| IN-05 | info | deferred | Deferred (05-19): low impact; a second open is already ignored mid-flight, keyboard and chips cover the scroll trap, the rest is cosmetic |
| IN-06 | info | open | - |
| IN-07 | info | open | - |
| IN-08 | info | open | - |
| IN-09 | info | open | - |
| IN-10 | info | open | - |
| CR-01 | critical | fixed | Fixed (05-16): outline-none removed from button/input/select/toggle; guard lib/focus-ring.test.ts; confirmed by re-review 0a8e8cc (not in the current review) |
| CR-02 | critical | fixed | Fixed (05-15): MobileBar renders validated Listen link from listenLink(); confirmed by re-review 0a8e8cc (not in the current review) |
| WR-01 | warning | fixed | Fixed (05-17): lib/flight-lifecycle.ts id-bound abandon timer, fake-clock race test; confirmed by re-review 0a8e8cc (not in the current review) |
| WR-02 | warning | fixed | Fixed (05-18): lib/disposer.ts LIFO registry on failure and dispose paths of crate-scene.ts; confirmed by re-review 0a8e8cc (not in the current review) |
| WR-03 | warning | fixed | Fixed (05-15, 05-18): allow-list at session page and buildSleeveSession read boundaries; confirmed by re-review 0a8e8cc (not in the current review) |
| WR-04 | warning | fixed | Fixed (05-19): decadeAxis derives bounds from data; follow-up WR-08 (no lower sanity floor); confirmed by re-review 0a8e8cc (not in the current review) |
| WR-05 | warning | fixed | Fixed (05-17): ArchiveClient keys CrateView on session set, model frozen per mount; confirmed by re-review 0a8e8cc (not in the current review) |
| WR-06 | warning | fixed | Fixed (05-15): notFound() for sessions with no tracks; confirmed by re-review 0a8e8cc (not in the current review) |
| WR-07 | warning | fixed | Fixed (05-19): guarded request.text() + parseImportBody; confirmed by re-review 0a8e8cc (not in the current review) |
| IN-02 | info | fixed | Fixed (05-19): apple-token no-store + fixed 500 message; confirmed by re-review 0a8e8cc (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
