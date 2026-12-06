// lastfm-client.test.ts — specification harness for lib/lastfm-client.ts
// (quick 261206-vex). Run directly: `npx tsx lib/lastfm-client.test.ts`.
// The once-flags are module-level, so cases run in a fixed order.

import assert from "node:assert/strict";

import { fetchArtistTags, isLastfmEnabled } from "./lastfm-client";

const SENTINEL = "test-key-SENTINEL";

async function run() {
  const realFetch = globalThis.fetch;
  const realWarn = console.warn;
  const fetchCalls: string[] = [];
  const warnings: string[] = [];
  let nextBody: unknown = {};
  let reject = false;

  globalThis.fetch = (async (input: unknown) => {
    fetchCalls.push(String(input));
    if (reject) throw new TypeError(`connect failed ${SENTINEL}`);
    return { json: async () => nextBody } as Response;
  }) as typeof fetch;
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(" "));
  };

  const prevKey = process.env.LASTFM_API_KEY;
  const prevEnabled = process.env.LASTFM_ENABLED;
  process.env.LASTFM_API_KEY = SENTINEL;

  try {
    // Disabled (flag unset): no network call
    delete process.env.LASTFM_ENABLED;
    assert.equal(isLastfmEnabled(), false);
    assert.deepEqual(await fetchArtistTags("Culture"), []);
    assert.equal(fetchCalls.length, 0, "no fetch when disabled");
    process.env.LASTFM_ENABLED = "TRUE";
    assert.equal(isLastfmEnabled(), false, "only exact 'true' enables");
    process.env.LASTFM_ENABLED = "1";
    assert.equal(isLastfmEnabled(), false);

    // Enabled: error 33 warns exactly once
    process.env.LASTFM_ENABLED = "true";
    assert.equal(isLastfmEnabled(), true);
    nextBody = { error: 33, message: "Pro Required" };
    assert.deepEqual(await fetchArtistTags("Culture"), []);
    assert.equal(warnings.length, 1, "one warning for error 33");
    assert.ok(warnings[0].includes("33"));
    assert.ok(warnings[0].includes("Pro Required"));
    assert.deepEqual(await fetchArtistTags("Prince"), []);
    assert.equal(warnings.length, 1, "second identical error adds no warning");

    // Success: at most 5 lowercased names
    nextBody = {
      toptags: {
        tag: ["Rock", "Indie", "Soul", "Funk", "Jazz", "Blues"].map(
          (name, i) => ({ name, count: 100 - i }),
        ),
      },
    };
    assert.deepEqual(await fetchArtistTags("Culture"), [
      "rock",
      "indie",
      "soul",
      "funk",
      "jazz",
    ]);

    // Rejected fetch: [] without throwing, warning free of the key
    reject = true;
    assert.deepEqual(await fetchArtistTags("Culture"), []);
    assert.equal(warnings.length, 2, "rejected fetch warns once");
    reject = false;

    for (const w of warnings) {
      assert.ok(!w.includes(SENTINEL), `warning leaked the api key: ${w}`);
    }
  } finally {
    globalThis.fetch = realFetch;
    console.warn = realWarn;
    if (prevKey === undefined) delete process.env.LASTFM_API_KEY;
    else process.env.LASTFM_API_KEY = prevKey;
    if (prevEnabled === undefined) delete process.env.LASTFM_ENABLED;
    else process.env.LASTFM_ENABLED = prevEnabled;
  }

  console.log("lastfm-client.test.ts: all assertions passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
