---
phase: 05-record-shop-redesign
plan: "16"
subsystem: ui
tags: [a11y, focus, tailwind, shadcn, regression-test]
status: complete
gap_closure: true

requires:
  - phase: 05-record-shop-redesign
    provides: global :focus-visible rule in app/globals.css @layer base
provides:
  - Keyboard focus outline on every shared Button, Input, SelectTrigger, Toggle and ToggleGroupItem (WCAG 2.4.7, CR-01)
  - lib/focus-ring.test.ts repo-wide guard against outline resets without a ring
affects: [05-17]

actuals:
  tokens: 2600
  tasks: 2
  commits: 4
plan_head_before: 40cb9811be682be82f5b704cb8fdd47e77428bc2
commits: 4
plan_head_after: e7cedae4482f390e389e42eaf78ac6f9ada76504

tech-stack:
  added: []
  patterns:
    - "Primitives carry no outline utility; the single global :focus-visible rule is the indicator"
    - "Source-scanning guard test with a one-line allowlist (Gatefold dialog layer)"

key-files:
  created:
    - lib/focus-ring.test.ts
  modified:
    - components/ui/select.tsx
    - components/ui/toggle.tsx
    - components/ui/button.tsx
    - components/ui/input.tsx

key-decisions:
  - "Remove the bare outline-none token instead of adding focus-visible:outline-2: in Tailwind 4.3 the reset leaves --tw-outline-style none, so outline-2 alone draws nothing"
  - "Gatefold dialog layer (tabIndex -1, programmatic focus target) is the single allowlisted reset"

requirements-completed: [SC-1, CR-01]
---

# Phase 5 Plan 16: Focus Outline Restored on Shared Primitives Summary

Removed the `outline-none` utility from Button, Input, SelectTrigger and Toggle so the UI-SPEC's global 2px `var(--ring)` focus outline shows again, and added a repo-wide guard test so a reset without a ring fails loudly.

## Tasks

| Task | Name | Commits |
| ---- | ---- | ------- |
| 1 (tracer) | Select and Toggle show the outline; guard test created | RED 47f87eb, GREEN e0e553d |
| 2 | Button and Input; repo-wide guard | RED 51dcf8a, GREEN e7cedae |

## TDD

- **RED 1:** `npx tsx lib/focus-ring.test.ts` exited 1 with `AssertionError: components/ui/select.tsx:46 carries a bare outline reset that cancels the global focus outline`. Semantic assessment: the target assertion (no bare reset in the primitive) executed and failed on the planned line for the intended reason; not a syntax, import or fixture fault. The harness is a plain `node:assert` script, so the format-based `tdd-evidence` classifier does not apply.
- **GREEN 1:** deleting the token from select.tsx and toggle.tsx; test exit 0.
- **RED 2:** after adding button.tsx, input.tsx and the repo-wide walk, exit 1 with `components/ui/button.tsx:8 carries a bare outline reset ...`.
- **GREEN 2:** deleting the token from button.tsx and input.tsx; test exit 0.
- No REFACTOR commit needed.

## Verification

- `lib/focus-ring.test.ts` exit 0; all 25 `lib/*.test.ts` pass.
- `npx tsc --noEmit` and `npx biome check app components lib scripts db types` exit 0.
- Build exit 0. Prerendered markup check: Task 1 `primitives=7 withOutlineNone=0`; Task 2 `primitives=8 withOutlineNone=0` (was 7 and 8 respectively at the plan baseline).
- `outline-hidden` in select.tsx (SelectItem) retained; `:focus-visible` count in globals.css is 1.
- The visual tab-through in both themes remains a human item in 05-VERIFICATION.md.

## Deviations from Plan

None - plan executed exactly as written. One transient observation: the first of several back-to-back `npm run build` runs printed Google font module-not-found traces while piping to `tail`; the identical command re-run cleanly (exit 0, all 44 pages generated), so it was transient and not caused by this plan.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

- FOUND: lib/focus-ring.test.ts, components/ui/{select,toggle,button,input}.tsx
- FOUND commits: 47f87eb, e0e553d, 51dcf8a, e7cedae
