# Debug Knowledge Base

## import-first-click-fails (resolved 2026-12-07)
- **Symptom:** First "Start import" click always failed with "Could not reach the import endpoint"; the second click worked.
- **Root cause:** MusicKit v3 `configure()` is async, but the code didn't await it. `getInstance()` returns undefined until it resolves, so `authorize()` threw. The catch-all mislabelled the error as a network failure.
- **Fix:** 5d7ea5a. Configure once at script-ready and await it, enable the button only afterwards, and call `authorize()` with no preceding await. Typed `configure()` as returning a Promise.
- **Guard:** types/musickit.d.ts now types `configure()` as `Promise` and `getInstance()` as possibly undefined, so tsc catches misuse.
- **Lesson:** a catch-all error message hid the real failure. Log the caught error.
