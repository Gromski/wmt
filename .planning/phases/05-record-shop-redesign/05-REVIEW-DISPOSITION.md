---
phase: 05
review: 05-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: open
    title: "Shared Button / Input / Select / Toggle have no visible keyboard focus indicator (a11y regression)"
  - id: CR-02
    severity: critical
    disposition: open
    title: "Listen link is unreachable on phone-width viewports"
  - id: WR-01
    severity: warning
    disposition: open
    title: "Stale abandon timer can kill a later flight (CrateView)"
  - id: WR-02
    severity: warning
    disposition: open
    title: "A failed scene build leaks sleeve subscriptions, textures and geometry"
  - id: WR-03
    severity: warning
    disposition: open
    title: "Artwork templates are not allow-list-validated on the deck, crate and sleeve read path"
  - id: WR-04
    severity: warning
    disposition: open
    title: "Decade axis on /analytics hard-codes 1940 as the floor, silently dropping earlier picks"
  - id: WR-05
    severity: warning
    disposition: open
    title: "Scene rebuild on the same `<canvas>` after `forceContextLoss()`"
  - id: WR-06
    severity: warning
    disposition: open
    title: "Deck crashes for a session with no track rows"
  - id: WR-07
    severity: warning
    disposition: open
    title: "`/api/import` parses the request body unguarded"
  - id: IN-01
    severity: info
    disposition: deferred
    title: "Sleeve image cache never retries and never refreshes"
  - id: IN-02
    severity: info
    disposition: open
    title: "`apple-token` route could set `Cache-Control: no-store` and avoid echoing internals"
  - id: IN-03
    severity: info
    disposition: deferred
    title: "Newline replace is inconsistent"
  - id: IN-04
    severity: info
    disposition: deferred
    title: "Liner-note artists line always ends with an ellipsis"
  - id: IN-05
    severity: info
    disposition: deferred
    title: "Misc minor items"
open: 10
total: 14
unparsed: 4
recorded: 2026-12-09T10:24:10.166Z
---

# Phase 05: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | open | - (not in the current review) |
| CR-02 | critical | open | - (not in the current review) |
| WR-01 | warning | open | - (not in the current review) |
| WR-02 | warning | open | - (not in the current review) |
| WR-03 | warning | open | - (not in the current review) |
| WR-04 | warning | open | - (not in the current review) |
| WR-05 | warning | open | - (not in the current review) |
| WR-06 | warning | open | - (not in the current review) |
| WR-07 | warning | open | - (not in the current review) |
| IN-01 | info | deferred | Deferred (05-19): static site; a failed cover already falls back to the picker tile; stale sleeves only follow a local admin backfill before reload (not in the current review) |
| IN-02 | info | open | - (not in the current review) |
| IN-03 | info | deferred | Deferred (05-19): no defect today; derived titles carry at most one forced break, so first-newline replace gives the same text (not in the current review) |
| IN-04 | info | deferred | Deferred (05-19): the trailing ellipsis follows sketch 004's liner style; truncation-aware wording is a UI-review copy call (not in the current review) |
| IN-05 | info | deferred | Deferred (05-19): low impact; a second open is already ignored mid-flight, keyboard and chips cover the scroll trap, the rest is cosmetic (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
