// crate-labels.test.ts — specification harness for lib/crate-labels.ts.
// Runnable directly via `npx tsx lib/crate-labels.test.ts`.

import assert from "node:assert/strict";

import {
  announceDivider,
  announceRecord,
  catalogueRange,
  flatTitle,
  longDate,
  sessionsLabel,
} from "./crate-labels";

function run() {
  // A year with one session reads singular; zero and many read plural.
  assert.equal(sessionsLabel(1), "1 session");
  assert.equal(sessionsLabel(5), "5 sessions");
  assert.equal(sessionsLabel(0), "0 sessions");

  // Catalogue range: zero-padded, en dash, collapses for a single session.
  assert.equal(catalogueRange(4, 11), "WMT 004–011");
  assert.equal(catalogueRange(33, 33), "WMT 033");
  assert.equal(catalogueRange(10, 14), "WMT 010–014");

  // Long dates are UTC and never abbreviated (September stays September).
  assert.equal(longDate(Date.UTC(2024, 2, 12)), "12 March 2024");
  assert.equal(longDate(Date.UTC(2023, 8, 5)), "5 September 2023");
  assert.equal(longDate(null), null);

  // The newline in a fallback title shows as one space.
  assert.equal(flatTitle("WMT 012\nMAR 2024"), "WMT 012 MAR 2024");
  assert.equal(flatTitle("A Night Out in London"), "A Night Out in London");

  // Live-region text matches the UI-SPEC example.
  assert.equal(
    announceRecord({
      sessionNumber: 33,
      title: "A Night Out in London",
      dateMs: Date.UTC(2024, 2, 12),
      pulled: false,
    }),
    "WMT 033, A Night Out in London, 12 March 2024. Press Enter to pull it up.",
  );
  assert.equal(
    announceRecord({
      sessionNumber: 7,
      title: "Songs of Summer",
      dateMs: null,
      pulled: false,
    }),
    "WMT 007, Songs of Summer. Press Enter to pull it up.",
  );
  assert.equal(
    announceRecord({
      sessionNumber: 33,
      title: "A Night Out in London",
      dateMs: null,
      pulled: true,
    }),
    "WMT 033, A Night Out in London, pulled up. Tracklist open. Press Escape to put it back.",
  );
  // A fallback title that already starts "WMT nnn" is not read twice.
  assert.equal(
    announceRecord({
      sessionNumber: 33,
      title: "WMT 033\nDEC 2026",
      dateMs: Date.UTC(2026, 11, 6),
      pulled: false,
    }),
    "WMT 033 DEC 2026, 6 December 2026. Press Enter to pull it up.",
  );
  assert.equal(
    announceDivider({ year: 2026, count: 1 }),
    "2026, 1 session. Press Enter to step into 2026.",
  );

  console.log("crate-labels: all assertions passed");
}

run();
