---
status: resolved
trigger: "First click on \"Start import\" on /dashboard always fails with \"Import failed. Could not reach the import endpoint. Check your connection and retry.\" — clicking a second time works."
created: 2026-12-06
updated: 2026-12-07
---

# Debug: import-first-click-fails

## Symptoms

- **Expected:** First click on "Start import" (/dashboard) authorizes Apple Music and runs the import.
- **Actual:** First click immediately shows "Import failed. Could not reach the import endpoint. Check your connection and retry." No POST /api/import reaches the dev server. Second click works (full import, ~3.4 min, POST /api/import 200).
- **Errors:** Dev server relays browser errors: `[browser] ⨯ unhandledRejection: TypeError: Load failed` and `[browser] Failed to fetch RSC payload for http://localhost:3000/dashboard. Falling back to browser navigation. TypeError: Load failed`. ("Load failed" is Safari's generic fetch-failure TypeError.)
- **Timeline:** Always, since the import feature existed. Every first click fails.
- **Reproduction:** Safari, http://localhost:3000/dashboard, signed in as admin, click "Start import". The user reports NO Apple ID / MusicKit popup appears before the error — error shows straight away.
- **Environment:** Next.js 16.2.9 dev (Turbopack), `next dev` on localhost:3000. Auth client baseURL = NEXT_PUBLIC_APP_URL ?? http://localhost:3000 (resolves to localhost:3000). Turbopack warns workspace root inferred as ~/ due to stray empty ~/package-lock.json.
- **Relevant code:** components/ImportTriggerCard.tsx (loads MusicKit v3 script, configures with dev token, `MusicKit.getInstance().authorize()` inside onClick, then streaming fetch to /api/import); app/api/import/route.ts (streaming response, maxDuration 300); lib/apple-dev-token.ts.
- **Notes:** The "Could not reach the import endpoint" message is presumably a catch-all in ImportTriggerCard for any thrown error — the failure may be in an earlier step (dev-token fetch, MusicKit script load/configure, authorize) rather than the import fetch itself. Do not read .env.local (secret guard); ask the user if a value is needed.

## Current Focus

- hypothesis: H1 — `MusicKit.configure()` (v3) is ASYNC (returns a Promise; the instance is only registered after internal awaits) but ImportTriggerCard calls it without `await` and immediately calls `MusicKit.getInstance().authorize()`. On the first click `getInstance()` returns `undefined` (no instance registered yet), so `.authorize()` throws a synchronous TypeError, which the catch-all in handleStart reports as "Could not reach the import endpoint". By the second click the first click's configure() has finished registering the instance, so getInstance() returns it and authorize() works.
- test: DONE. (a) static read of CDN musickit.js; (b) Playwright WebKit+Chromium with real musickit.js (scratchpad/mk/repro.cjs); (c) drove the REAL ImportTriggerCard via a temp harness page in WebKit (scratchpad/mk/click-repro.cjs).
- expecting/result: CONFIRMED. getInstance() === undefined immediately after un-awaited configure(); defined after awaiting. Real component: click #1 -> toast "Could not reach the import endpoint", no window.open/popup, 0 import POSTs; click #2 -> authorize() reaches window.open.
- next_action: Apply fix (configure once at script-ready, await it, keep instance in a ref; click handler calls authorize() with no preceding await), then re-run click-repro.cjs, revert-and-reconfirm, typecheck + biome; delete temp harness page app/zz-repro-import.

reasoning_checkpoint:
  hypothesis: "ImportTriggerCard calls the async MusicKit.configure() without awaiting it and immediately calls MusicKit.getInstance().authorize(); on a fresh page getInstance() is undefined (instance is only registered after configure's internal awaits), so authorize() throws a TypeError that the catch-all reports as 'Could not reach the import endpoint'. After the first click's configure() settles, later clicks find an instance and work."
  confirming_evidence:
    - "Apple musickit.js v3: configure is an async generator that does No.push(instance) after awaits; getInstance returns undefined when No.length===0 (read from the CDN source)"
    - "Playwright WebKit and Chromium: un-awaited configure() -> getInstance() === undefined and .authorize throws TypeError; after await -> instance with authorize()"
    - "Real component in WebKit: click #1 toast 'Could not reach the import endpoint', no popup, 0 import POSTs; click #2 reaches window.open. dev.log shows 2x GET /api/apple-token 200 and a single POST /api/import, no browser error for the failed click (catch-all swallows)"
  falsification_test: "If awaiting configure() (or configuring ahead of the click) and then clicking once did NOT make the first click reach authorize() in the real component, the hypothesis would be wrong/incomplete."
  fix_rationale: "Root cause is using the instance before configure() resolved. Fix configures once when the script is ready (awaiting the promise, storing the instance) and enables the button only then, so the click handler calls authorize() immediately and synchronously within the user gesture (also removes the token fetch from the gesture path, which Safari's popup rules favour). Not a symptom patch (e.g. retry-on-failure or double-click)."
  blind_spots: "Cannot click in the user's real Safari with a real Apple ID; popup-blocker/ITP behaviour and Apple's real authorize round-trip are untested here (throwaway token only reaches window.open). Dev token has 1h expiry, so a card left open >1h needs a refresh path."
  candidate_causes:
    - "code: un-awaited async configure() + getInstance() undefined on fresh load (CONFIRMED)"
    - "environment: Safari popup blocking after async gap in the click handler (not the cause of this failure -- error is a synchronous TypeError before any popup attempt; but a risk for the fix, mitigated by authorize() being called with no preceding await)"
    - "config/data: dev token or Apple credentials invalid (ruled out: both /api/apple-token calls 200 and the second click authorizes fine)"
  and_gate: "no -- reproduced deterministically with only the missing await on a fresh page load; Chromium reproduces too so no Safari-specific second condition is required."

## Evidence

- timestamp: 2026-12-06
  checked: dev.log request sequence for the failing click + the working click
  found: `GET /api/apple-token 200` appears twice (343ms then 30ms), then `POST /api/import 200 in 3.4min`. There is NO `[browser]` error line at all for the failed click (browser errors earlier in the log are from the sign-in flow and the RSC-payload fallback, unrelated). The catch in handleStart swallows the error without console output.
  implication: First click DID reach the dev server for step 1 (token fetch OK, so NOT a network/endpoint failure). Failure happened after the token fetch and before the import fetch: i.e. in MusicKit.configure / getInstance().authorize(). The "Load failed" lines in the log are red herrings from other flows (sign-in CORS preflight, RSC fetch fallback).

- timestamp: 2026-12-06
  checked: components/ImportTriggerCard.tsx handleStart lines 40-146
  found: `window.MusicKit.configure({...})` is not awaited (line 60); `window.MusicKit.getInstance().authorize()` called synchronously on next line (66). The only try/catch is a catch-all with a fixed "Could not reach the import endpoint" toast and no logging (line 139). types/musickit.d.ts declares configure() as returning `void` (wrong for v3).
  implication: Any throw between token fetch and import fetch is mislabelled as a network error.

- timestamp: 2026-12-06
  checked: Apple's CDN musickit.js v3 (downloaded to scratchpad/mk/musickit.js, read-only inspection)
  found: `function configure(e){return _configure.apply(this,arguments)}` where `_configure = _async_to_generator(function*(e){ ... yield findKeySystemPreference(p.runtime); const h=new n(...); return jo||(yield cleanupInstances()), s&&(yield s(h)), No.push(h), dispatchDocumentEvent(Ln.configured), h })`. `getInstance = function(e){ if (0!==No.length) return void 0===e ? No[No.length-1] : No.find(n=>n.id===e) }` -> returns undefined while the instance list `No` is empty. The instance is pushed only after the awaits complete.
  implication: Directly supports H1. configure() returns Promise<instance>; getInstance() right after an un-awaited configure() is undefined on a fresh page load.

- timestamp: 2026-12-06
  checked: Playwright WebKit (Safari engine) + Chromium, real musickit.js, throwaway ES256 dev token (scratchpad/mk/repro.cjs)
  found: `MusicKit.configure(cfg)` returns a Promise; `MusicKit.getInstance()` immediately after = undefined in BOTH engines; `undefined.authorize()` throws TypeError ("undefined is not an object (evaluating 'immediate.authorize')" in WebKit). After `await configure()` -> getInstance() returns an instance with authorize().
  implication: Mechanism confirmed; not Safari-specific.

- timestamp: 2026-12-06
  checked: Real ImportTriggerCard in WebKit via temp harness page app/zz-repro-import (stubbing /api/apple-token and /api/import; scratchpad/mk/click-repro.cjs webkit 2) -- PRE-FIX
  found: click #1 -> toast "Import failed. Could not reach the import endpoint. Check your connection and retry.", authorizeReachedWindowOpen=false, importPosts=0. click #2 -> authorizeReachedWindowOpen=true. No console/page errors (catch swallows).
  implication: Exact reproduction of the user's symptom against the real component, including the "second click works" behaviour.

## Eliminated

- hypothesis: Network/"Load failed" failure on the import endpoint or token endpoint
  evidence: dev.log shows both GET /api/apple-token calls returned 200 and there are no `[browser]` error lines correlated with the import clicks; the "Load failed" browser errors precede the import clicks and correspond to sign-in (OPTIONS preflight) / RSC fetch.
  timestamp: 2026-12-06

## Resolution

root_cause: ImportTriggerCard.handleStart called `window.MusicKit.configure(...)` without awaiting it and then immediately `window.MusicKit.getInstance().authorize()`. In MusicKit JS v3 configure() is async and the instance is registered only after it resolves, so on a freshly loaded page getInstance() is undefined and `.authorize()` throws a synchronous TypeError ("undefined is not an object ..." in Safari). The catch-all in handleStart mislabels every thrown error as "Could not reach the import endpoint" and logged nothing. By the second click the first click's configure() had resolved, so getInstance() returned an instance. types/musickit.d.ts wrongly declared configure() as void / getInstance() as always-defined, so TypeScript could not flag it.
fix: Configure MusicKit once, awaited, when the script is ready (next/script onReady; token fetched then), keep the instance in a ref, enable the button only when ready. handleStart calls instance.authorize() directly with no preceding await (preserves the user gesture, better for Safari popup rules); re-configures first only if the 1h dev token is >50 min old. authorize() failures get their own message; catch-all now console.errors; stale "Connecting to Apple Music..." progress cleared in finally; shared toastHttpError helper (behavior-preserving). Types fixed: configure(): Promise<MusicKitInstance>, getInstance(): MusicKitInstance | undefined.
verification:
  target_test: { result: pass, note: "no test suite in repo; agent-authored Playwright harness against the REAL component (temp page, deleted): scratchpad/mk/click-repro.cjs + flow-test.cjs. WebKit+Chromium: first click now reaches window.open (authorize) with no error toast, token fetched once at load; happy path POSTs musicUserToken to /api/import and shows success; cancelled authorize shows clear message and recovers; stale token (+55min) re-fetches; button re-enables on reload" }
  mutation_check: { result: skipped, reason_if_skipped: "no Stryker / no test suite configured", mutant_killed: n/a }
  no_op_deletion: { result: pass, deletion_justified_by_rca: n/a, note: "diff is additive/restructuring; removed code (inline token fetch, un-awaited configure, duplicate status toasts) is replaced by prepareMusicKit/toastHttpError with the same behavior" }
  adjacent_tests: { result: skipped, suites_run: [], reason: "no test suite; `tsc --noEmit` exit 0 and `biome check` clean on changed files" }
  revert_and_reconfirm: { result: pass, bug_returned_on_revert: true, fixed_on_reapply: true }
  guardrail_verdict: accepted
  not_verified: real Safari + real Apple ID popup + real Apple authorize round-trip (human-verify checkpoint)
files_changed: [components/ImportTriggerCard.tsx, types/musickit.d.ts]

## Human Verification

- 2026-12-07: User confirmed in Safari on a fresh dev server (cache cleared): a single click on "Start import" opened the Apple popup and the import completed (POST /api/import 200 in 17.7s). Fix 5d7ea5a is pushed.
