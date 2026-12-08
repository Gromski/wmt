---
phase: 05-record-shop-redesign
plan: "04"
subsystem: ui
tags: [restyle, auth, sonner, next-themes, shadcn, admin]

requires:
  - phase: 05-01
    provides: token layer (--input, --destructive, shadow-chip), printed-panel Card, 44px Button, font-condensed
provides:
  - "/sign-in as the Staff entrance (heading, 44px ink-bordered inputs, condensed labels)"
  - Alert as a printed panel with a 4px destructive left rule
  - Theme-following Sonner toasts rendered as printed panels
  - Shop table header (Archivo Narrow 700, 12px, uppercase, 2px ink rule)
  - Dashboard inputs, Remove ghost button, attribution error rows in the shop style
affects: [05-05, admin dashboard]

actuals:
  tokens: 2600
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Shop input style as a class string (h-11, 1.5px border-input, 4px radius, bg-card); focus comes from the global outline"
    - "Alert destructive variant = border-l-4 border-l-destructive on the printed-panel base"

key-files:
  created: []
  modified:
    - app/sign-in/page.tsx
    - components/ui/alert.tsx
    - components/ui/sonner.tsx
    - components/ui/table.tsx
    - components/SessionDateTable.tsx
    - components/AppleLinkOverridesCard.tsx
    - components/AttributionErrorCard.tsx
    - app/dashboard/page.tsx

key-decisions:
  - "Attribution card outer Alert keeps the default variant plus border-l-4 border-l-destructive (not variant=destructive) so the row text stays in foreground colour; only the icon and rules are red"
  - "Sonner reads resolvedTheme from next-themes, defaulting to system; toast className carries border-2 shadow-chip font-sans"

requirements-completed: [SC-1]

coverage:
  - id: D1
    description: "Sign-in is the Staff entrance in the shop style with unchanged zod validation, authClient calls and error toasts"
    requirement: SC-1
    verification:
      - kind: other
        ref: "npm run typecheck; npx biome check app components lib scripts db; DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build; grep acceptance criteria"
        status: pass
    human_judgment: true
    rationale: "Visual appearance in day and night and the wrong-password toast need a browser; not observed here"
  - id: D2
    description: "Toasts follow the active theme and render as printed panels; Alert has the destructive left-rule variant"
    requirement: SC-1
    verification:
      - kind: other
        ref: "grep useTheme components/ui/sonner.tsx; grep border-l-4 components/ui/alert.tsx; build"
        status: pass
    human_judgment: true
    rationale: "Theme switching of toasts is only observable in a browser"
  - id: D3
    description: "Dashboard keeps every control, state and the admin gate while tables, inputs, Remove button and error rows use the shop style"
    requirement: SC-1
    verification:
      - kind: other
        ref: "build; grep Removing…; grep 'session.user.role === \"admin\"'; no rounded-md in SessionDateTable/AppleLinkOverridesCard"
        status: pass
    human_judgment: true
    rationale: "Plan marks the empty/loading/error/progress states in both themes as a backstop human check; needs an admin session in a browser"

duration: 10min
completed: 2026-12-08
status: complete
plan_head_before: dd54916c5b9b027e50afba02e6aeb4cfaa418504
plan_head_after: 0ba97fba116ae01e3f0ec19c23f5d029f76aeb38
---

# Phase 5 Plan 04: Staff entrance and shop back office Summary

**Sign-in becomes the "Staff entrance" and the admin dashboard moves onto the shop token layer (44px ink-bordered inputs, narrow-caps table headers, 4px destructive left rules, theme-following panel toasts) with zero behaviour change**

## Performance

- **Duration:** ~10 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08
- **Tasks:** 2 (1 tracer, 1 auto)
- **Files:** 8 modified

## Accomplishments

- `/sign-in` has an Archivo 900 28px uppercase "Staff entrance" heading above the card; the card keeps the "Sign in" / "Create account" mode label. Three inputs use the shop input class and labels are condensed 700 12px uppercase. The zod schemas, `authClient.signIn.email` / `signUp.email`, redirects and toast copy are untouched.
- `Alert` base is a printed panel (`rounded-[4px] border-2 border-foreground`); the destructive variant adds a 4px destructive left rule.
- `Toaster` follows `useTheme().resolvedTheme` instead of a forced dark theme, and styles toasts as panels (card background, ink border, 4px radius, chip shadow).
- `Table` header cells use `font-condensed` 700 12px uppercase tracking 2px; header row has a 2px ink bottom rule; body rows keep hairline `border-border`.
- `SessionDateTable` / `AppleLinkOverridesCard` inputs are 44px with 1.5px borders and 4px radius (date input and number column in Space Mono). `Remove` is a ghost button with destructive text; the `Removing…` in-flight label and immediate behaviour are unchanged.
- `AttributionErrorCard` drops the inline amber styles: the card gets a 4px destructive left rule, and each error row gets `border-[1.5px] border-foreground border-l-4 border-l-destructive`.
- Dashboard `<h1>` uses the Heading role. The `redirect("/sign-in")` and `role === "admin"` gate are unchanged.

## Task Commits

1. **Task 1: Staff entrance, alerts and toasts (tracer)** - `f5170dd` (feat)
2. **Task 2: Dashboard tables, inputs and error rows** - `0ba97fb` (feat)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"`, automated-only verify, `HUMAN_VERIFY_MODE=end-of-phase`: typecheck, scoped biome and the production build were run after the tracer commit (build passed) and the five acceptance greps passed, so expansion proceeded with no checkpoint.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Scoped lint and explicit build env instead of bare `npm run lint` / `npm run build`**
- **Found during:** Tasks 1 and 2 verify
- **Issue:** `npm run lint` fails on 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (deferred-items.md from 05-01); `npm run build` needs `DATABASE_URL` and `BETTER_AUTH_SECRET`.
- **Fix:** Used `npx biome check app components lib scripts db` and `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build`. biome.json untouched.

### Judgement calls

- The attribution card's outer `Alert` was given the default variant plus a destructive left rule rather than `variant="destructive"`, since the destructive variant would turn all the card's text red (the plan only asks for a left rule plus text on the rows).
- The sleeve-free dashboard, role gate and API routes were not edited, per the plan.

**Total deviations:** 1 auto-fixed (blocking, tooling). **Impact:** none on scope.

## Issues Encountered

None. The human-check (run `npm run dev`, sign in as admin, view /dashboard in day and night, submit a wrong password) was not performed; it needs a browser and an admin session and is left for `/gsd-verify-work`.

## Known Stubs

None.

## Threat Flags

None. T-05-10 and T-05-11 mitigations hold: the sign-in call, zod validation, `redirect("/sign-in")` and the `role === "admin"` gate are unchanged and guarded by acceptance greps; no API routes were edited; T-05-SC: no packages installed.

## Next Phase Readiness

Admin and auth surfaces now share the shop identity. All `lib/*.test.ts` suites still pass (16/16).

## Self-Check: PASSED

- Modified files exist; commits `f5170dd` and `0ba97fb` are on main.
- Acceptance criteria: Staff entrance = 1, rounded-md in sign-in = 0, authClient.signIn.email = 1, useTheme in sonner = 2, border-l-4 in alert = 1, uppercase in table = 1, rounded-md in SessionDateTable + AppleLinkOverridesCard = 0, `Removing…` = 1, admin role gate = 1.
- typecheck, scoped biome and the production build pass.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
