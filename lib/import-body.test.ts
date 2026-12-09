// import-body.test.ts — specification harness for lib/import-body.ts (WR-07).
// Pure, no DB: runnable directly via `npx tsx lib/import-body.test.ts`,
// mirroring lib/repeats.test.ts.

import assert from "node:assert/strict";

import { MAX_MUSIC_USER_TOKEN, parseImportBody } from "./import-body";

function run() {
  assert.equal(MAX_MUSIC_USER_TOKEN, 8192);

  // Empty or malformed JSON → Invalid JSON
  for (const raw of ["", "{"]) {
    assert.deepEqual(parseImportBody(raw), {
      ok: false,
      error: "Invalid JSON",
    });
  }

  // Parsed but not an object with a non-empty string token → Missing
  for (const raw of [
    "null",
    "[]",
    "42",
    '"x"',
    "{}",
    '{"musicUserToken":123}',
    '{"musicUserToken":""}',
  ]) {
    assert.deepEqual(
      parseImportBody(raw),
      { ok: false, error: "Missing musicUserToken" },
      `expected Missing musicUserToken for ${raw}`,
    );
  }

  // Header-unsafe or oversize tokens → Invalid
  const bad = [
    "has space",
    "line\r\nbreak",
    "café",
    "a".repeat(MAX_MUSIC_USER_TOKEN + 1),
  ];
  for (const token of bad) {
    assert.deepEqual(
      parseImportBody(JSON.stringify({ musicUserToken: token })),
      { ok: false, error: "Invalid musicUserToken" },
      `expected Invalid musicUserToken for ${JSON.stringify(token.slice(0, 20))}`,
    );
  }

  // A base64-like token at exactly the cap is accepted untouched
  const unit = "Ab+/=Zz09";
  const maxToken = unit
    .repeat(Math.ceil(MAX_MUSIC_USER_TOKEN / unit.length))
    .slice(0, MAX_MUSIC_USER_TOKEN);
  assert.equal(maxToken.length, MAX_MUSIC_USER_TOKEN);
  assert.deepEqual(
    parseImportBody(JSON.stringify({ musicUserToken: maxToken })),
    { ok: true, musicUserToken: maxToken },
  );

  console.log("import-body.test.ts: all assertions passed");
}

run();
