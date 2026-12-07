// apple-catalog-match.test.ts — specification harness for
// lib/apple-catalog-match.ts (quick 261207-jub). Pure logic with fake deps,
// no network or DB. Run directly: `npx tsx lib/apple-catalog-match.test.ts`.

import assert from "node:assert/strict";
import {
  appleSongUrl,
  isCatalogSongId,
  type MissingCatalogTrack,
  recoverCatalogIds,
} from "./apple-catalog-match";
import type { AppleCatalogSong } from "./apple-music-client";
import { buildAppleTagRows } from "./artist-tags";

function track(
  key: number,
  overrides: Partial<MissingCatalogTrack> = {},
): MissingCatalogTrack {
  return {
    key,
    title: "Billie Jean",
    artistName: "Michael Jackson",
    albumName: "Thriller",
    durationMs: 293000,
    playParamsCatalogId: null,
    ...overrides,
  };
}

function song(
  id: string,
  attrs: Partial<NonNullable<AppleCatalogSong["attributes"]>> = {},
): AppleCatalogSong {
  return {
    id,
    attributes: {
      name: "Billie Jean",
      artistName: "Michael Jackson",
      albumName: "Thriller",
      durationInMillis: 293000,
      isrc: "USSM19902990",
      releaseDate: "1982-11-30",
      genreNames: ["Pop", "Music"],
      ...attrs,
    },
  };
}

async function run() {
  // ── id / url helpers ──────────────────────────────────────────────────
  assert.equal(isCatalogSongId("1234567"), true);
  assert.equal(isCatalogSongId("i.AbC123"), false);
  assert.equal(isCatalogSongId(""), false);
  assert.equal(isCatalogSongId("12a"), false);
  assert.equal(appleSongUrl("111"), "https://music.apple.com/gb/song/111");

  // ── playParams path: single track ─────────────────────────────────────
  {
    const calls: string[][] = [];
    const logs: string[] = [];
    const res = await recoverCatalogIds(
      [track(0, { playParamsCatalogId: "111" })],
      {
        fetchSongs: async (ids) => {
          calls.push(ids);
          return [song("111")];
        },
        log: (l) => logs.push(l),
      },
    );
    assert.equal(res.recovered.length, 1);
    assert.deepEqual(res.unrecovered, []);
    const r = res.recovered[0];
    assert.equal(r.key, 0);
    assert.equal(r.method, "playParams");
    assert.equal(r.appleId, "111");
    assert.equal(r.isrc, "USSM19902990");
    assert.equal(r.releaseYear, 1982);
    assert.deepEqual(r.genreNames, ["Pop", "Music"]);
    assert.equal(r.matchedTitle, "Billie Jean");
    assert.equal(r.matchedArtist, "Michael Jackson");
    assert.equal(r.matchedAlbum, "Thriller");
    assert.equal(r.url, "https://music.apple.com/gb/song/111");
    assert.deepEqual(calls, [["111"]]);

    // genre path: recovered genreNames flow into buildAppleTagRows
    assert.deepEqual(
      buildAppleTagRows([
        { artistName: "Michael Jackson", genreNames: r.genreNames },
      ]),
      [{ artistName: "Michael Jackson", tag: "Pop", rank: 1, source: "apple" }],
    );
  }

  // ── deduplicated, single fetch ────────────────────────────────────────
  {
    const calls: string[][] = [];
    const res = await recoverCatalogIds(
      [
        track(0, { playParamsCatalogId: "111" }),
        track(1, { playParamsCatalogId: "111" }),
        track(2, { playParamsCatalogId: "222" }),
      ],
      {
        fetchSongs: async (ids) => {
          calls.push(ids);
          return [song("111"), song("222", { name: "Other" })];
        },
      },
    );
    assert.deepEqual(calls, [["111", "222"]]);
    assert.equal(res.recovered.length, 3);
    assert.deepEqual(
      res.recovered.map((r) => r.appleId),
      ["111", "111", "222"],
    );
  }

  // ── no playParams ids: fetchSongs never called ────────────────────────
  {
    let called = false;
    const res = await recoverCatalogIds([track(0), track(1)], {
      fetchSongs: async () => {
        called = true;
        return [];
      },
    });
    assert.equal(called, false);
    assert.deepEqual(res.recovered, []);
    assert.deepEqual(
      res.unrecovered.map((t) => t.key),
      [0, 1],
    );
  }

  // ── id not in catalog: unrecovered + log names the id ─────────────────
  {
    const logs: string[] = [];
    const res = await recoverCatalogIds(
      [track(0, { playParamsCatalogId: "999" })],
      { fetchSongs: async () => [], log: (l) => logs.push(l) },
    );
    assert.deepEqual(res.recovered, []);
    assert.deepEqual(
      res.unrecovered.map((t) => t.key),
      [0],
    );
    assert.ok(
      logs.some((l) => l.includes("999")),
      "log names the missing id",
    );
  }

  // ── fetchSongs throws: resolves, unrecovered, error logged ────────────
  {
    const logs: string[] = [];
    const res = await recoverCatalogIds(
      [track(0, { playParamsCatalogId: "111" }), track(1)],
      {
        fetchSongs: async () => {
          throw new Error("Apple Music API 500 on /catalog/gb/songs");
        },
        log: (l) => logs.push(l),
      },
    );
    assert.deepEqual(res.recovered, []);
    assert.deepEqual(
      res.unrecovered.map((t) => t.key),
      [0, 1],
    );
    assert.ok(logs.some((l) => l.includes("Apple Music API 500")));
  }

  // ── non-numeric playParams id never sent or returned ──────────────────
  {
    const calls: string[][] = [];
    const res = await recoverCatalogIds(
      [track(0, { playParamsCatalogId: "i.AbC123" })],
      {
        fetchSongs: async (ids) => {
          calls.push(ids);
          return [song("i.AbC123")];
        },
      },
    );
    assert.deepEqual(calls, []);
    assert.deepEqual(res.recovered, []);
    assert.deepEqual(
      res.unrecovered.map((t) => t.key),
      [0],
    );
  }

  // ── every key appears exactly once ────────────────────────────────────
  {
    const input = [
      track(5, { playParamsCatalogId: "111" }),
      track(6),
      track(7, { playParamsCatalogId: "999" }),
      track(8, { playParamsCatalogId: "111" }),
    ];
    const res = await recoverCatalogIds(input, {
      fetchSongs: async () => [song("111")],
    });
    const keys = [
      ...res.recovered.map((r) => r.key),
      ...res.unrecovered.map((t) => t.key),
    ].sort();
    assert.deepEqual(keys, [5, 6, 7, 8]);
  }

  console.log("apple-catalog-match.test.ts: all assertions passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
