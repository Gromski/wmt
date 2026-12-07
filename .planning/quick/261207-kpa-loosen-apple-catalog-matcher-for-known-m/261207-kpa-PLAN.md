---
quick_id: 261207-kpa
type: quick
wave: 1
autonomous: true
depends_on: [261207-jub]
files_modified:
  - lib/apple-catalog-match.ts
  - lib/apple-catalog-match.test.ts
  - app/api/import/route.ts
  - app/sessions/[sessionNumber]/page.tsx (only if needed, see Task 2)
---

# Quick 261207-kpa: Loosen Apple catalog matcher for known misses; search YouTube-fallback tracks

## Context

Quick 261207-jub added Apple ID recovery (playParams → strict gb search). The first real
import recovered 16/26 via search (0 via playParams — every playParams catalogId was
"not in gb catalog"). Two read-only probes (`probe-missing.txt`, `probe-missing2.txt` in this
folder) show exactly why the rest failed. Evidence (gb storefront):

| Track (ours) | Apple candidate | Why rejected | Rule to add |
|---|---|---|---|
| "Hurt You So (S&M Mix)" – Jonny L, 347813ms | 1646571038 "Hurt You So (S&M Mix)" – Jonny L [Hurt You So - EP] 359413ms | exact title+artist, Δ11.6s > 5s | R1 |
| "Magic Number" – De La Soul, 196402ms | 1673853425 "The Magic Number" – De La Soul [3 Feet High and Rising] 195884ms | leading "The" | R2 |
| "Strangers (feat. A$AP Rocky and Run the Jewels)" – Black Thought & Danger Mouse, 248000 | 1733885277 same title – Danger Mouse & Black Thought [Cheat Codes] 248000 | artist order swapped | R3 |
| "Blake's 7" – Mark Ayres [Cult TV Themes, Vol. 1] 266720 | 1749995155 "Main Theme (From "Blake’s 7")" – Mark Ayres [Cult TV Themes, Vol. 1] 266720 | title differs; same album, identical duration | R4 |
| YouTube fallback "Open Book" – Prince (no duration) | 1703959173 "Open Book" – Prince [Diamonds And Pearls (Super Deluxe Edition)] | fallbacks never searched | R5 |
| YouTube fallback "Fruit Cake" – Fred Schneider & The Superions | 1538493855 "Fruitcake" – The Superions [Destination... Christmas!] | never searched; "Fruit Cake" vs "Fruitcake"; credit is a subset | R5 + R6 |

Known-unrecoverable in gb (must stay unmatched — use as negative tests where applicable):
Under the Boardwalk (Tom Tom Club — US storefront only), Yeke Yeke (Hardfloor Mix) (only
"[Mixed]" DJ-mix / other edits exist — must NOT match "Yeke Yeke (Hardfloor Mix) [Mixed]"
or "(Hardfloor Remix) [Mixed]"), Cholera, Весна (must NOT match "Весна чілі"), Walls of
Jerusalem (Remastered) (candidate "(Yabby You Meets King Tubby)" — leave unmatched),
Inspiration (only "[Mixed]" DJ versions / different artist credit — leave unmatched),
Circus 9000, Words of Wisdom (Snuff), Rollers Music, Be alrite, Iron Man (Rahzel),
Diamond Rings (DND), The Seed (Kemet Crew).

## Tasks

### Task 1 (TDD): matcher rules in lib/apple-catalog-match.ts

Add failing cases to `lib/apple-catalog-match.test.ts` first (use the exact candidate data
above, including decoy candidates from the probe files), then implement:

- **R1** Exact-title tier (normalised full title incl. mix/remix segment equal) with matching
  artist: accept with a wider duration tolerance `EXACT_TITLE_DURATION_TOLERANCE_MS = 30000`.
  Core-tier matches keep the ±5s tolerance. Candidates whose title carries a `[Mixed]` /
  `(Mixed)` / "DJ Mix" marker never match a track whose own title lacks it.
- **R2** Title keys ignore one leading article ("the", "a", "an") — for both exact and core
  comparison (do it in the key, not by loosening other rules).
- **R3** `artistsMatch` also returns true when the sets of normalised credited names are
  equal regardless of order.
- **R4** Album-anchored match: same artist, normalised album names equal (non-empty), and
  both durations known with |Δ| ≤ 1000ms → accept regardless of title (tier name `album`).
  Lowest preference: only used if no exact/core candidate exists.
- **R6** Compact title equality (normalised title with all spaces removed) counts as
  `exact` (Fruit Cake ↔ Fruitcake). Artist subset: when duration is unknown and titles are
  exact, also accept if one side's credited-name set is a non-empty subset of the other's
  (Fred Schneider & The Superions ⊇ The Superions). Do not apply the subset rule to core tier.

Keep all existing tests green; existing behaviour for already-tested cases must not change
except where a rule above deliberately widens it. Add the negative cases listed under
"Known-unrecoverable" where the probe gives candidate data (Yeke Yeke, Весна, Walls of
Jerusalem, Inspiration, Tom Tom Club gb search results).

Verify: `npx tsx lib/apple-catalog-match.test.ts` and all `lib/*.test.ts` pass.

### Task 2: search YouTube-fallback tracks too (app/api/import/route.ts)

Fallback tracks (parsed from the description, `youtubeUrl` set, `appleId: null`) currently
never go through recovery. Run them through the **search** step only (no playParams; no
duration, so only exact-tier / R6 matches can succeed — enforced by the matcher). On a match,
set `appleId`, `isrc`, `releaseYear`, `genreNames` on the fallback track and KEEP its
`youtubeUrl`, position and attribution exactly as today. Include them in the
`appleIdRecovery` report (recovered list with method "search"; unrecovered list otherwise)
so they appear in the dashboard review list. Check `app/sessions/[sessionNumber]/page.tsx`
renders the Apple link when a track has both appleId and youtubeUrl; if it only shows one,
show both (minimal change).

Genres from these matches must flow through the existing `buildAppleTagRows` path (they will
if `genreNames` is populated on the track before tag rows are built — confirm).

Verify: `npm run typecheck`, `npx biome check lib app components`, all lib tests.

## Constraints

- Do not change apple_ids for tracks that already have a catalog relationship.
- Positions, attribution and session dates unchanged.
- Do not read .env.local; do not run `next build` or touch `.next` (dev server running);
  do not modify local.db or data/archive.db; do not push.
- Commit per task: `test(quick-261207-kpa): …`, `feat(quick-261207-kpa): …`, ending with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit on the current branch
  (main) — orchestrator authorises default-branch commits for this task, as with 261206-vex.

## Expected outcome after user re-import

Newly linked: Hurt You So, Magic Number, Strangers, Blake's 7, Open Book, Fruit Cake (6).
Everything already linked unchanged (baseline diff from 261207-jub: changed=0).
