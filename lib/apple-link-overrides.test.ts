// apple-link-overrides.test.ts — specification harness for
// lib/apple-link-overrides.ts (quick 261207-lcc).
// Run directly: `npx tsx lib/apple-link-overrides.test.ts`.

import assert from "node:assert/strict";

import {
  catalogSongMetadata,
  classifyOverrides,
  indexOverrides,
  overrideKey,
  overrideKeyPart,
  overrideTrackFields,
  parseAppleMusicSongInput,
  splitMissingByOverride,
} from "./apple-link-overrides";

function run() {
  // ── parseAppleMusicSongInput: accepted forms ──────────────────────────
  assert.deepEqual(
    parseAppleMusicSongInput(
      "https://music.apple.com/gb/song/cholera/1234567890",
    ),
    { ok: true, appleId: "1234567890", storefront: "gb" },
  );
  assert.deepEqual(
    parseAppleMusicSongInput("https://music.apple.com/gb/song/1234567890"),
    { ok: true, appleId: "1234567890", storefront: "gb" },
    "song URL without slug",
  );
  assert.deepEqual(
    parseAppleMusicSongInput(
      "https://music.apple.com/gb/song/cholera/1234567890/",
    ),
    { ok: true, appleId: "1234567890", storefront: "gb" },
    "trailing slash accepted",
  );
  assert.deepEqual(
    parseAppleMusicSongInput(
      "https://music.apple.com/gb/album/whores-breakfast/987654321?i=1234567890",
    ),
    { ok: true, appleId: "1234567890", storefront: "gb" },
    "album link carries the song in ?i=",
  );
  assert.deepEqual(
    parseAppleMusicSongInput(
      "https://music.apple.com/us/album/tom-tom-club/123?ls=1&i=456",
    ),
    { ok: true, appleId: "456", storefront: "us" },
  );
  assert.deepEqual(parseAppleMusicSongInput("  1234567890  "), {
    ok: true,
    appleId: "1234567890",
    storefront: null,
  });

  // ── parseAppleMusicSongInput: rejected forms ──────────────────────────
  const rejected = [
    "",
    "i.AbC123",
    "12345678901234567890",
    "https://music.apple.com/gb/album/whores-breakfast/987654321",
    "https://music.apple.com/gb/album/whores-breakfast/987654321?i=abc",
    "https://music.apple.com/gb/song/cholera/abc",
    "http://music.apple.com/gb/song/x/1",
    "https://music.apple.com.evil.example/gb/song/x/1",
    "https://evil.example/gb/song/x/1",
    "https://geo.music.apple.com/gb/song/x/1",
    "https://user:pw@music.apple.com/gb/song/x/1",
    "https://music.apple.com:8443/gb/song/x/1",
    "https://music.apple.com/gb/playlist/x/pl.123",
    "https://music.apple.com/gb/artist/x/123",
    "https://music.apple.com/GBR/song/x/1",
    "https://music.apple.com/gb/song/a/b/123",
    "javascript:alert(1)",
    "x".repeat(501),
  ];
  for (const input of rejected) {
    const r = parseAppleMusicSongInput(input);
    assert.equal(r.ok, false, `should reject: ${input.slice(0, 60)}`);
    if (!r.ok) {
      assert.ok(r.error.length > 0, "error is non-empty");
      if (input.length > 0 && input.length <= 60) {
        assert.ok(!r.error.includes(input), "error never echoes the input");
      }
    }
  }

  // ── overrideKeyPart / overrideKey ─────────────────────────────────────
  assert.equal(
    overrideKeyPart("  Walls  of Jerusalem (Remastered) "),
    "walls of jerusalem (remastered)",
  );
  assert.equal(overrideKeyPart("Весна"), "весна");
  assert.equal(
    overrideKeyPart("Mory Kanté"),
    overrideKeyPart("Mory Kanté"),
    "NFKC joins precomposed and combining forms",
  );
  assert.notEqual(
    overrideKeyPart("Walls of Jerusalem (Remastered)"),
    overrideKeyPart("Walls of Jerusalem"),
    "qualifiers are kept",
  );
  assert.equal(
    overrideKey(6, "Cholera", "The Rebel Wheel"),
    overrideKey(6, " cholera ", "THE REBEL WHEEL"),
  );
  assert.notEqual(
    overrideKey(6, "Cholera", "The Rebel Wheel"),
    overrideKey(7, "Cholera", "The Rebel Wheel"),
  );

  // ── splitMissingByOverride ────────────────────────────────────────────
  const mkOverride = (
    id: number,
    sessionNumber: number,
    title: string,
    artist: string,
    appleId = "111",
  ) => ({
    id,
    sessionNumber,
    titleKey: overrideKeyPart(title),
    artistKey: overrideKeyPart(artist),
    appleId,
    isrc: null as string | null,
    releaseYear: null as number | null,
    genreNames: "[]",
  });
  const o29 = mkOverride(1, 29, "Yeke Yeke (Hardfloor Mix)", "Mory Kanté");
  const o30 = mkOverride(2, 30, "Yeke Yeke (Hardfloor Mix)", "Mory Kanté");
  const index = indexOverrides([o29, o30]);
  const missing = [
    {
      key: 3,
      title: "Yeke Yeke (Hardfloor Mix)",
      artistName: "Mory Kanté",
      extra: "keep me",
    },
    { key: 7, title: "Other", artistName: "X", extra: "other" },
  ];
  const split = splitMissingByOverride(29, missing, index);
  assert.deepEqual(split.overridden, [{ key: 3, override: o29 }]);
  assert.deepEqual(split.remaining, [missing[1]]);
  assert.equal(split.remaining[0].extra, "other", "extra fields preserved");
  const splitOther = splitMissingByOverride(31, missing, index);
  assert.equal(
    splitOther.overridden.length,
    0,
    "S29/S30 overrides never match S31",
  );
  assert.deepEqual(splitOther.remaining, missing);

  // ── overrideTrackFields ───────────────────────────────────────────────
  assert.deepEqual(
    overrideTrackFields({
      ...o29,
      appleId: "1",
      isrc: "GBX",
      releaseYear: 1989,
      genreNames: '["Dance","Music"]',
    }),
    {
      appleId: "1",
      isrc: "GBX",
      releaseYear: 1989,
      genreNames: ["Dance", "Music"],
    },
  );
  assert.deepEqual(
    overrideTrackFields({ ...o29, genreNames: "not json" }).genreNames,
    [],
  );
  assert.deepEqual(
    overrideTrackFields({ ...o29, genreNames: '{"a":1}' }).genreNames,
    [],
  );
  assert.deepEqual(
    overrideTrackFields({ ...o29, genreNames: '[1,"Pop"]' }).genreNames,
    ["Pop"],
  );

  // ── catalogSongMetadata ───────────────────────────────────────────────
  assert.deepEqual(
    catalogSongMetadata({
      id: "1",
      attributes: {
        isrc: "GBX",
        releaseDate: "1989-05-01",
        genreNames: ["Dance"],
      },
    }),
    { isrc: "GBX", releaseYear: 1989, genreNames: ["Dance"] },
  );
  assert.deepEqual(catalogSongMetadata({ id: "1" }), {
    isrc: null,
    releaseYear: null,
    genreNames: [],
  });
  assert.equal(
    catalogSongMetadata({ id: "1", attributes: { releaseDate: "abc" } })
      .releaseYear,
    null,
  );

  // ── classifyOverrides ─────────────────────────────────────────────────
  const a = mkOverride(10, 6, "Cholera", "The Rebel Wheel", "42");
  const b = mkOverride(
    11,
    9,
    "Walls of Jerusalem (Remastered)",
    "Yabby You",
    "43",
  );
  const c = mkOverride(12, 11, "Весна", "DakhaBrakha", "44");
  const d = mkOverride(13, 15, "Under the Boardwalk", "Tom Tom Club", "45");
  const statuses = classifyOverrides(
    [a, b, c, d],
    [
      {
        sessionNumber: 6,
        title: "Cholera",
        artistName: "The Rebel Wheel",
        appleId: "42",
      },
      {
        sessionNumber: 9,
        title: "Walls of Jerusalem (Remastered)",
        artistName: "Yabby You",
        appleId: "999",
      },
      {
        sessionNumber: 11,
        title: "Весна",
        artistName: "DakhaBrakha",
        appleId: null,
      },
      {
        sessionNumber: 16,
        title: "Under the Boardwalk",
        artistName: "Tom Tom Club",
        appleId: null,
      },
    ],
  );
  assert.equal(statuses.get(10), "applied");
  assert.equal(statuses.get(11), "superseded");
  assert.equal(statuses.get(12), "not-applied");
  assert.equal(statuses.get(13), "no-matching-track");

  console.log("apple-link-overrides.test.ts: all assertions passed");
}

try {
  run();
} catch (e) {
  console.error(e);
  process.exit(1);
}
