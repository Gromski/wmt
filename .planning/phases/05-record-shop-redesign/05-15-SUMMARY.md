---
phase: 05-record-shop-redesign
plan: "15"
subsystem: ui
tags: [nextjs, react, deck, mobile, security, tailwind]
status: complete
gap_closure: true

requires:
  - phase: 05-record-shop-redesign
    provides: DeckClient, MobileBar, listenLink(), isAppleArtworkTemplate()
provides:
  - Sticky phone bar with a 44px Listen link-out (SC-4, CR-02)
  - Session page read boundary that allow-lists artwork templates (WR-03 deck half)
  - Empty session renders the "No such record" not-found page (WR-06)
affects: [05-17 DeckClient transition timing edits]

actuals:
  tokens: 2500
  tasks: 2
  commits: 2
plan_head_before: 1b614794575dc29cf1eae5247f7f6e5d660c651c
commits: 2
plan_head_after: ac6fa54955fc9888b80d47a152833d80aa97260f

tech-stack:
  added: []
  patterns:
    - "Two literal grid-template class strings chosen by prop so Tailwind generates both"
    - "Read-time allow-list at the server page boundary before data reaches client components"

key-files:
  created: []
  modified:
    - components/deck/MobileBar.tsx
    - components/deck/DeckClient.tsx
    - app/sessions/[sessionNumber]/page.tsx

key-decisions:
  - "MobileBar builds no URL: href is only listenLink() output (T-05-33)"
  - "Artwork allow-list lives once in the session page mapping, covering every deck consumer (T-05-34)"

requirements-completed: [SC-4, CR-02, WR-06, WR-03]

duration: 8 min
completed: 2026-12-09
---

# Phase 5 Plan 15: Mobile bar Listen link and session read boundary Summary

Sticky phone bar now carries a 44px external Listen link fed by the server-validated `listenLink()` output, and the session page allow-lists artwork templates and 404s empty sessions.

## Accomplishments

- MobileBar takes a `listen` prop and renders an `<a target="_blank" rel="noopener noreferrer">` with the existing `BTN` 44px class, `aria-label`/`title` from the link label, and a visible arrow glyph. The grid switches between the five-column and four-column templates (both literal strings) depending on whether a link exists, so picks with no Apple id or YouTube URL show no link.
- DeckClient passes `listen={track.listen}` to MobileBar; `DeckTrack.artworkUrl` doc comment now states where the allow-list is enforced.
- Session page only passes `artworkUrl` when `isAppleArtworkTemplate` accepts it (else null, so the picker-colour tile shows), and calls `notFound()` when `tracks` is empty, before `buildSleeveSession`.

## Task Commits

1. Task 1 (tracer): mobile bar Listen link - `3223e9c`
2. Task 2: artwork allow-list and empty-session not-found - `ac6fa54`

## Verification

- Prerendered `.next/server/app/sessions/1.html` "Now spinning controls" section contains the music.apple.com href, `target="_blank"` and `rel="noopener noreferrer"`: OK (tracer re-run after both tasks too).
- `mzstatic.com` occurrences in session 1 HTML: 37 (>= 30, covers still flow).
- `tsc --noEmit`, scoped `biome check app components lib scripts db types`, and `npm run build` all exit 0.
- All `lib/*.test.ts` pure tests pass.
- Acceptance greps: `rel="noopener noreferrer"` 1, `listen.href` 1, `listen={track.listen}` 2 in DeckClient, only `href=` in MobileBar is `href={listen.href}`, guard (line 163) precedes `buildSleeveSession({` (line 167).
- Browser feel on a real phone (tapping the arrow in the bar) remains a human item in 05-VERIFICATION.md.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Biome a11y/useAnchorContent rejected the aria-hidden glyph span**
- **Found during:** Task 1
- **Issue:** The plan specified the arrow inside an `aria-hidden="true"` span; Biome flags an anchor whose only content is aria-hidden.
- **Fix:** Put the arrow glyph directly as anchor text; the accessible name still comes from `aria-label`.
- **Files modified:** components/deck/MobileBar.tsx
- **Commit:** 3223e9c

**Total deviations:** 1 auto-fixed. **Impact:** none on behaviour or accessible name.

## Known Stubs

None.

## Threat Flags

None. T-05-33, T-05-34 and T-05-35 mitigations are implemented as planned.

## Issues Encountered

None.

## Self-Check: PASSED

Files exist (MobileBar.tsx, DeckClient.tsx, page.tsx, this SUMMARY); commits 3223e9c and ac6fa54 are ancestors of HEAD.
