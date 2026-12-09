---
status: diagnosed
trigger: "focus-ring-invisible-tab-stops: UAT Test 3 (05-UAT.md, gap G-05-3). User: 'Tabbing seems to cyel through search, crate and then two other options that I can't disern'"
created: 2026-12-09T16:00:00Z
updated: 2026-12-09T16:55:00Z
goal: find_root_cause_only
---

## Current Focus

hypothesis: CONFIRMED. The crate <canvas> (tabIndex=0, role=group "Record crates") is the invisible tab stop: its only focus indicator is a 3px 50%-alpha box-shadow ring drawn OUTSIDE the canvas box, and the canvas fills the padding box of an overflow-hidden container, so the ring is fully clipped. The other half of the symptom (header links, theme toggle, chips, arrows, panel buttons never noticed) is Safari's default of not tabbing to links/buttons.
test: done (Playwright chromium + webkit; pixel diff, overflow override, computed styles)
expecting: n/a
next_action: return ROOT CAUSE FOUND to caller (diagnose-only)
bug_class: Bohrbug (deterministic, reproduces every run)
reasoning_checkpoint:
  hypothesis: "Canvas focus ring is invisible because it is a box-shadow outside the canvas box and the canvas exactly fills an overflow:hidden parent, which clips it; Safari-default tab behaviour reduces the in-page tab order to search, Crate radio, canvas, then page exit, which is the user's cycle."
  confirming_evidence:
    - "WebKit Tab run: INPUT -> radio Crate -> CANVAS -> BODY -> repeat. Canvas computed outline-style none, box-shadow 3px at 50% alpha."
    - "Canvas rect [106,255.6,1174,899.6] equals container padding box (container [104,253.6,1176,901.6], 2px border, overflow hidden)."
    - "Corner crop focused vs blurred is byte-identical in WebKit; forcing container overflow:visible makes a faint ring appear outside the border."
    - "Chromium screenshot with canvas focused shows no indicator (ft/chromium-light-1280-17.png)."
  falsification_test: "If the canvas ring were visible (any pixel change on focus inside/around the container) the hypothesis would be wrong; pixel diff shows none."
  fix_rationale: "Not applied (diagnose-only). Direction: draw the indicator inside the clip (ring-inset / negative outline-offset on the canvas) or put the ring on the container via has-[canvas:focus-visible]; use the global 2px solid var(--ring) rather than a 50% ring."
  blind_spots: "Real Safari was not driven (no automation permission); WebKit result comes from Playwright WebKit, which matched Safari defaults (links/buttons skipped). The 4th stop is observed as page exit (BODY) in WebKit; in real Safari that would be browser UI, which I cannot confirm."
  candidate_causes:
    - "code(CSS): canvas ring clipped by overflow-hidden parent (confirmed)"
    - "environment: Safari default does not tab to links/buttons, so header/chips/arrows/panel buttons are not stops at all (confirmed in Playwright WebKit; user Safari prefs show no tab-to-links key set)"
    - "code(test gap): lib/focus-ring.test.ts accepts any line containing focus-visible:ring- and does not scan outline-hidden, so it passed while the stop was invisible (confirmed: test passes)"
  and_gate: "yes. The user-visible symptom needs both the clipped canvas ring (code) and Safari's reduced tab order (environment) to produce 'search, crate, two stops I cannot discern'. In Chromium the same canvas bug exists but is buried among 17 visible stops."

## Symptoms

expected: Every keyboard tab stop on /sessions (and header, /analytics) shows a visible 2px ring-coloured outline with 2px offset, in both day and night themes, and tab order reaches the expected controls (header Sign in/out + theme toggle, search, view toggle, crate controls such as year chips / arrows / Open this record / Put it back).
actual: "Tabbing seems to cyel through search, crate and then two other options that I can't disern" (user tested on /sessions in Crate view; tab order appears to be search -> Crate view-toggle -> two stops with no visible focus indication, then cycles. Header links / theme toggle / year chips / arrow buttons apparently not noticed as stops.)
errors: None reported
reproduction: Test 3 in UAT. Production build (`next start`) at /sessions, Crate view (default). Desktop browser, keyboard Tab.
started: Discovered during UAT, after gap plan 05-16 removed outline-none from components/ui/{button,input,select,toggle}.tsx and added lib/focus-ring.test.ts.

## Eliminated

## Evidence

- timestamp: 2026-12-09T16:00:00Z
  checked: app/globals.css, components/ui/{button,input,toggle,toggle-group}.tsx
  found: global `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }` in @layer base; primitives carry no outline reset.
  implication: Primitives (Button, Input, Toggle) are fine in principle.
- timestamp: 2026-12-09T16:00:00Z
  checked: components/crate/CrateChrome.tsx, components/crate/CrateView.tsx
  found: CHIP class (arrows, year chips, Latest) = `outline-none ... focus-visible:ring-3 focus-visible:ring-ring/50`. Crate <canvas tabIndex=0> = `focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50`, and sits inside container `relative overflow-hidden` with canvas `h-full w-full`. Skip link = `focus:outline-none` (has border).
  implication: These bypass the global outline with a 50%-alpha 3px box-shadow ring; lib/focus-ring.test.ts allows it because the line contains `focus-visible:ring-`. Canvas ring is a box-shadow outside the canvas box inside an overflow-hidden parent.
- timestamp: 2026-12-09T16:00:00Z
  checked: components/crate/TracklistPanel.tsx
  found: aside has `inert={!open}` + aria-hidden when closed, translated off-canvas. Buttons inside are Button primitive (global outline).
  implication: Closed panel should not be a tab stop (to be verified at runtime).

- timestamp: 2026-12-09T16:20:00Z
  checked: Playwright webkit (Safari-like defaults) Tab order on /sessions (scripts in scratchpad focus-tab.mjs)
  found: stops cycle exactly 3 in-page stops then BODY (focus leaves page): INPUT search (visible 2px outline) -> BUTTON role=radio "Crate" (visible 2px outline) -> CANVAS role=group "Record crates" (outline none, 3px ring at 50% alpha) -> BODY/none -> repeat. Header links/theme toggle/Sign in, skip link, arrows, year chips, Latest are NOT stops in WebKit (links and buttons are not tabbable under Safari default; only text fields and elements with explicit tabindex are).
  implication: matches user's report ("search, crate, then two other options I can't discern") — the in-page stops they could not see are the canvas (invisible ring) plus the page-exit stop (browser UI / body).
- timestamp: 2026-12-09T16:25:00Z
  checked: Playwright chromium Tab order on /sessions, light theme
  found: 17 stops: logo, Sessions, Analytics, theme toggle, Sign in, search, Crate radio, skip link, Previous crate, 2021..2026 chips, Back to latest, CANVAS, then BODY. Header/search/Crate toggle/Prev etc. all have visible outline or ring; chips draw a faint 3px 50%-alpha grey halo (screenshot ft/chromium-light-1280-10.png). CANVAS focused: no visible indication (ft/chromium-light-1280-17.png).
  implication: canvas is the one hard-invisible tab stop in both engines.
- timestamp: 2026-12-09T16:30:00Z
  checked: canvas focus: computed style, geometry, screenshots focused vs overflow:visible override vs blurred (focus-canvas.mjs)
  found: canvas computed `outline-style: none`, `box-shadow: ... oklab(0.2186 ... / 0.5) 0 0 0 3px`; canvas box [106,255.6,1174,899.6] == container padding box (container [104,253.6,1176,901.6], border 2px, overflow:hidden). Focused crop of top-left corner is byte-identical to blurred crop in WebKit (no pixels change). With container overflow forced to visible, a faint grey ring appears outside the container border (ft/cv-webkit-light-focused-unclipped.png).
  implication: ROOT CAUSE #1 confirmed: the ring is a box-shadow drawn outside the canvas box, and the canvas fills the overflow-hidden container so the ring is clipped entirely. Even the global outline (offset 2px) would be clipped the same way.

- timestamp: 2026-12-09T16:40:00Z
  checked: pulled-state Tab (Enter on canvas, then Tab) in chromium and webkit (focus-pulled.mjs)
  found: Chromium: canvas -> "Open this record" (solid 2px outline, visible) -> "Put it back" (visible) -> panel <ol> scroller (visible) -> BODY. WebKit: after pull, Tab leaves the page (BODY), then search, Crate, canvas again; the panel buttons are not stops under Safari defaults. Closed panel is inert (not a stop).
  implication: Open this record / Put it back are NOT broken; they use the Button primitive and the global outline. They simply are not reachable in Safari without "Press Tab to highlight each item".
- timestamp: 2026-12-09T16:45:00Z
  checked: Safari prefs on this machine (defaults read com.apple.Safari), ~/.claude/memory/tools/claude-admin.md
  found: no TabsToLinks / tab-to-links key present (default off). Memory note says another site "fails silently in Safari. Use Chrome/Brave", indicating Safari is the user's usual browser.
  implication: strong circumstantial evidence the UAT ran in Safari with default Tab behaviour.
- timestamp: 2026-12-09T16:50:00Z
  checked: /analytics Tab pass (chromium dark) and svg probe
  found: stops 7-10 are four <svg class="recharts-surface" tabindex=0 role=application> (radar charts) with computed outline-style none and no box-shadow. Source: components/ui/chart.tsx ChartContainer class `[&_.recharts-surface]:outline-hidden` (stock shadcn). On focus the only change is a small Recharts active dot at the first vertex (ft/an-svg-focused.png vs an-svg-blurred.png), not a ring.
  implication: Same defect class on /analytics (four ring-less tab stops), outside the user's /sessions report but inside UAT Test 3's expected scope.
- timestamp: 2026-12-09T16:52:00Z
  checked: npx tsx lib/focus-ring.test.ts
  found: "all assertions passed". hasRingReplacement() accepts any line containing focus-visible:ring-; the test only inspects class strings, never rendered visibility; `outline-hidden` (chart.tsx, select item) is never scanned.
  implication: The gate that 05-16 added cannot see a clipped or faint ring; this is why the regression was not caught.

## Resolution

root_cause: "(1) components/crate/CrateView.tsx:354 the crate <canvas> (tabIndex=0, role=group) drops the global outline (focus-visible:outline-none) and substitutes focus-visible:ring-3 focus-visible:ring-ring/50, a box-shadow painted outside the canvas box; the canvas is h-full w-full inside a `relative overflow-hidden border-2` container (CrateView.tsx:~345), so the ring is clipped entirely and the stop shows no indicator (the global outline offset 2px would be clipped the same way). (2) Environment: under Safari defaults only text fields and explicit-tabindex elements are tab stops, so the in-page cycle is search -> Crate radio -> canvas -> browser UI; header links, theme toggle, Sign in/out, arrows, year chips, Latest, Open this record and Put it back are never stops (browser setting, not an app defect). (3) Gate gap: lib/focus-ring.test.ts treats any focus-visible:ring- class as a valid replacement and never checks clipping/visibility, so 05-16 passed with the canvas indicator invisible."
fix: "(not applied, diagnose-only) Give the canvas an indicator that survives the clip: ring-inset or outline-offset negative, or move it to the container via has-[canvas:focus-visible]; use the full-strength 2px var(--ring) outline instead of ring/50. Also consider replacing CHIP's outline-none + ring-3/50 with the global outline, and removing [&_.recharts-surface]:outline-hidden from components/ui/chart.tsx (or adding an inset ring) for /analytics. Extend lib/focus-ring.test.ts to flag outline-hidden and, ideally, add a browser check that screenshot differs on focus for the canvas."
verification: "n/a (diagnose-only). Evidence from Playwright chromium 1255 and webkit 2388 against the production server at :3000."
files_changed: []
