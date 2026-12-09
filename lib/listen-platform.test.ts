// listen-platform.test.ts — specification harness for lib/listen-platform.ts:
// the platform tuple, byPlatform, platformVariants and (Task 2) the stored
// preference parsing and pre-paint init script. Pure, no DOM. Runnable directly
// via `npx tsx lib/listen-platform.test.ts`; exits 1 if any case fails.

import assert from "node:assert/strict";

import {
  byPlatform,
  DEFAULT_PLATFORM,
  PLATFORMS,
  platformVariants,
} from "./listen-platform";

const failures: string[] = [];
function test(name: string, fn: () => void) {
  try {
    fn();
  } catch (e) {
    failures.push(name);
    console.error(`FAIL: ${name}\n${e instanceof Error ? e.message : e}\n`);
  }
}

test("PLATFORMS and DEFAULT_PLATFORM: Apple stays the default", () => {
  assert.deepEqual([...PLATFORMS], ["apple", "spotify"]);
  assert.equal(DEFAULT_PLATFORM, "apple");
});

test("byPlatform: computes both choices", () => {
  assert.deepEqual(
    byPlatform((p) => p.toUpperCase()),
    { apple: "APPLE", spotify: "SPOTIFY" },
  );
});

test("platformVariants: no choices -> []", () => {
  assert.deepEqual(platformVariants({ apple: null, spotify: null }), []);
});

test("platformVariants: a single non-null choice -> one untagged entry", () => {
  const a = { href: "https://a.example/x" };
  assert.deepEqual(platformVariants({ apple: a, spotify: null }), [
    { variant: null, link: a },
  ]);
  assert.deepEqual(platformVariants({ apple: null, spotify: a }), [
    { variant: null, link: a },
  ]);
});

test("platformVariants: two choices with the same href collapse to one", () => {
  const yt = { href: "https://www.youtube.com/watch?v=abc" };
  const out = platformVariants({ apple: yt, spotify: { ...yt } });
  assert.equal(out.length, 1);
  assert.equal(out[0].variant, null);
  assert.equal(out[0].link.href, yt.href);
});

test("platformVariants: two different hrefs -> apple then spotify, tagged", () => {
  const a = { href: "https://music.apple.com/gb/song/1" };
  const s = { href: "https://open.spotify.com/track/abc" };
  assert.deepEqual(platformVariants({ apple: a, spotify: s }), [
    { variant: "apple", link: a },
    { variant: "spotify", link: s },
  ]);
});

if (failures.length > 0) {
  console.error(`listen-platform.test.ts: ${failures.length} failing`);
  process.exit(1);
}
console.log("listen-platform.test.ts: all assertions passed");
