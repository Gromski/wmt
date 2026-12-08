# Phase 05 deferred items

## From 05-01

- `npm run lint` (`biome check .`) exits non-zero on the repo as a whole: 244 errors, 68 warnings, 88 infos, all in sketch artefacts under `.planning/sketches/**` and `.claude/skills/sketch-findings-warwick-massive-tunage/sources/**` (throwaway HTML/JS mockups: `useButtonType`, `useIterableCallbackReturn`, `noAssignInExpressions`, formatting). Not caused by Phase 5 source changes; `npx biome check app components lib` is clean. Plan verify commands that chain `npm run lint` will therefore fail until biome ignores those directories (suggest adding `.planning/sketches` and `.claude/skills` to `files.includes` exclusions in `biome.json`). Out of scope for 05-01, left unchanged.
