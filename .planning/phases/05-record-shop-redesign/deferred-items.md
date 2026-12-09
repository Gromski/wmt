# Phase 05 deferred items

## From 05-01

- `npm run lint` (`biome check .`) exits non-zero on the repo as a whole: 244 errors, 68 warnings, 88 infos, all in sketch artefacts under `.planning/sketches/**` and `.claude/skills/sketch-findings-warwick-massive-tunage/sources/**` (throwaway HTML/JS mockups: `useButtonType`, `useIterableCallbackReturn`, `noAssignInExpressions`, formatting). Not caused by Phase 5 source changes; `npx biome check app components lib` is clean. Plan verify commands that chain `npm run lint` will therefore fail until biome ignores those directories (suggest adding `.planning/sketches` and `.claude/skills` to `files.includes` exclusions in `biome.json`). Out of scope for 05-01, left unchanged.

## From the gap closure (05-19)

The gap closure (plans 05-15..05-19) fixes CR-01, CR-02, WR-01..WR-07 and IN-02. The other four Info findings from 05-REVIEW.md are deferred.

- **IN-01: Sleeve image cache never retries and never refreshes.** The site is static, a failed cover already falls back to the picker-colour tile, and stale sleeves only follow a local admin backfill before a reload. Revisit if covers are seen failing in production or sleeves need a live refresh.
- **IN-03: Newline replace is inconsistent.** No defect today: derived titles carry at most one forced break, so a first-newline replace gives the same text as `flatTitle()`. Revisit if a title source allows more than one line break.
- **IN-04: Liner-note artists line always ends with an ellipsis.** The trailing ellipsis follows sketch 004's liner style, and truncation-aware wording is a copy call for a UI review. Revisit if a UI review asks for truncation-aware copy.
- **IN-05: Misc minor items.** Low impact: a second open is already ignored mid-flight, keyboard and chip controls cover the wheel and touch scroll trap, and the rest is cosmetic. Revisit on user reports of the crate trapping page scroll, selection changing during a flight, or faux bold on Space Mono.
