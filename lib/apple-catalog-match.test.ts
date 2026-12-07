// apple-catalog-match.test.ts — specification harness for
// lib/apple-catalog-match.ts (quick 261207-jub). Pure logic with fake deps,
// no network or DB. Run directly: `npx tsx lib/apple-catalog-match.test.ts`.

import assert from "node:assert/strict";
import {
  appleSongUrl,
  artistsMatch,
  buildSearchTerm,
  isCatalogSongId,
  type MissingCatalogTrack,
  normalizeForMatch,
  pickCatalogMatch,
  recoverCatalogIds,
  titleKeys,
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

  // ── normalizeForMatch ─────────────────────────────────────────────────
  assert.equal(normalizeForMatch("Björk"), "bjork");
  assert.equal(normalizeForMatch("Mory Kanté"), "mory kante");
  assert.equal(normalizeForMatch("Весна"), "весна");
  assert.equal(normalizeForMatch("S&M"), "s and m");
  assert.equal(normalizeForMatch("Don’t Stop!"), "dont stop");

  // ── titleKeys ─────────────────────────────────────────────────────────
  assert.equal(
    titleKeys("Absolute Beginners (Single Version) [2002 Remaster]").core,
    "absolute beginners",
  );
  assert.equal(
    titleKeys("Walls of Jerusalem (Remastered)").core,
    "walls of jerusalem",
  );
  assert.equal(
    titleKeys("Tweeter and the Monkey Man (Remastered 2016)").core,
    "tweeter and the monkey man",
  );
  assert.equal(
    titleKeys("Tribal Base (feat. Barrington Levy & Tenor Fly)").core,
    "tribal base",
  );
  assert.equal(titleKeys("Billie Jean - 2008 Remaster").core, "billie jean");
  assert.equal(
    titleKeys("Hurt You So (S&M Mix)").core,
    "hurt you so s and m mix",
  );
  assert.equal(
    titleKeys("Yeke Yeke (Hardfloor Mix)").core,
    "yeke yeke hardfloor mix",
  );
  assert.equal(titleKeys("I Ran (So Far Away)").core, "i ran so far away");
  assert.equal(
    titleKeys("Song (Live) (Remastered)").core,
    "song live",
    "Live kept alongside Remastered",
  );
  assert.equal(
    titleKeys("Song (Radio Edit) [2011 Remaster]").core,
    "song radio edit",
  );
  assert.equal(
    titleKeys("Billie Jean (Remastered)").exact,
    "billie jean remastered",
  );

  // ── artistsMatch ──────────────────────────────────────────────────────
  assert.equal(artistsMatch("The Stone Roses", "Stone Roses"), true);
  assert.equal(artistsMatch("Björk", "Bjork"), true);
  assert.equal(
    artistsMatch("Black Thought & Danger Mouse", "Black Thought, Danger Mouse"),
    true,
  );
  assert.equal(artistsMatch("Jonny L", "Jonny Lang"), false);
  assert.equal(artistsMatch("DakhaBrakha", "ДахаБраха"), false);
  assert.equal(artistsMatch("", ""), false);

  // ── pickCatalogMatch ──────────────────────────────────────────────────
  {
    const lib = {
      title: "Hurt You So (S&M Mix)",
      artistName: "Jonny L",
      albumName: null,
      durationMs: 347813,
    };
    const plain = song("1", {
      name: "Hurt You So",
      artistName: "Jonny L",
      durationInMillis: 347000,
    });
    const mix = song("2", {
      name: "Hurt You So (S&M Mix)",
      artistName: "Jonny L",
      durationInMillis: 348500,
    });
    assert.equal(pickCatalogMatch(lib, [plain, mix])?.song.id, "2");
    assert.equal(pickCatalogMatch(lib, [plain]), null);
  }
  {
    const lib = {
      title: "Billie Jean",
      artistName: "Michael Jackson",
      albumName: null,
      durationMs: 293000,
    };
    assert.equal(
      pickCatalogMatch(lib, [song("1", { durationInMillis: 299000 })]),
      null,
      "6s away rejected",
    );
    assert.equal(
      pickCatalogMatch(lib, [song("1", { durationInMillis: 297000 })])?.song.id,
      "1",
      "4s away accepted",
    );
    assert.equal(
      pickCatalogMatch(lib, [song("1", { artistName: "The Bates" })]),
      null,
      "cover by another artist rejected",
    );
  }
  {
    const lib = {
      title: "Walls of Jerusalem (Remastered)",
      artistName: "Culture",
      albumName: null,
      durationMs: 240000,
    };
    const coreOnly = song("1", {
      name: "Walls of Jerusalem",
      artistName: "Culture",
      durationInMillis: 240000,
    });
    const exact = song("2", {
      name: "Walls of Jerusalem (Remastered)",
      artistName: "Culture",
      durationInMillis: 243000,
    });
    const m = pickCatalogMatch(lib, [coreOnly, exact]);
    assert.equal(m?.song.id, "2");
    assert.equal(m?.tier, "exact");
  }
  {
    const lib = {
      title: "Absolute Beginners (Single Version) [2002 Remaster]",
      artistName: "David Bowie",
      albumName: null,
      durationMs: 337667,
    };
    const cand = song("1", {
      name: "Absolute Beginners (Single Version)",
      artistName: "David Bowie",
      durationInMillis: 337000,
    });
    const m = pickCatalogMatch(lib, [cand]);
    assert.equal(m?.song.id, "1");
    assert.equal(m?.tier, "core");
  }
  {
    const lib = {
      title: "Billie Jean",
      artistName: "Michael Jackson",
      albumName: "Thriller",
      durationMs: 293000,
    };
    const compilation = song("1", {
      albumName: "Greatest Hits",
      durationInMillis: 293000,
    });
    const thriller = song("2", {
      albumName: "Thriller",
      durationInMillis: 295000,
    });
    assert.equal(pickCatalogMatch(lib, [compilation, thriller])?.song.id, "2");
  }
  {
    const lib = {
      title: "Walls of Jerusalem (Remastered)",
      artistName: "Culture",
      albumName: null,
      durationMs: null,
    };
    const coreOnly = song("1", {
      name: "Walls of Jerusalem",
      artistName: "Culture",
    });
    const exact = song("2", {
      name: "Walls of Jerusalem (Remastered)",
      artistName: "Culture",
    });
    assert.equal(
      pickCatalogMatch(lib, [coreOnly]),
      null,
      "core needs duration",
    );
    assert.equal(pickCatalogMatch(lib, [coreOnly, exact])?.song.id, "2");
  }
  {
    const lib = {
      title: "Billie Jean",
      artistName: "Michael Jackson",
      albumName: null,
      durationMs: 293000,
    };
    const bad: AppleCatalogSong[] = [
      song("abc"),
      { id: "3", attributes: { artistName: "Michael Jackson" } },
      { id: "4", attributes: { name: "Billie Jean" } },
    ];
    assert.equal(pickCatalogMatch(lib, bad), null);
  }

  // ── buildSearchTerm ───────────────────────────────────────────────────
  assert.equal(
    buildSearchTerm("Hurt You So (S&M Mix)", "Jonny L"),
    "Hurt You So S&M Mix Jonny L",
  );
  assert.equal(
    buildSearchTerm(
      "Absolute Beginners (Single Version) [2002 Remaster]",
      "David Bowie",
    ),
    "Absolute Beginners David Bowie",
  );
  assert.equal(
    buildSearchTerm(
      "Strangers (feat. A$AP Rocky and Run the Jewels)",
      "Black Thought & Danger Mouse",
    ),
    "Strangers Black Thought",
  );
  assert.equal(buildSearchTerm("Весна", "DakhaBrakha"), "Весна DakhaBrakha");

  // ── recoverCatalogIds: search step ────────────────────────────────────
  {
    const terms: string[] = [];
    const res = await recoverCatalogIds(
      [
        track(0, {
          title: "Hurt You So (S&M Mix)",
          artistName: "Jonny L",
          albumName: null,
          durationMs: 347813,
        }),
      ],
      {
        fetchSongs: async () => [],
        searchSongs: async (term) => {
          terms.push(term);
          return [
            song("42", {
              name: "Hurt You So (S&M Mix)",
              artistName: "Jonny L",
              albumName: "Hurt You So",
              durationInMillis: 348500,
              genreNames: ["Electronic", "Music"],
            }),
          ];
        },
      },
    );
    assert.deepEqual(terms, ["Hurt You So S&M Mix Jonny L"]);
    assert.equal(res.recovered.length, 1);
    assert.equal(res.recovered[0].method, "search");
    assert.equal(res.recovered[0].appleId, "42");
    assert.equal(res.recovered[0].matchedAlbum, "Hurt You So");
    assert.deepEqual(res.unrecovered, []);
  }
  {
    // playParams-confirmed never searches; absent playParams id falls through
    const terms: string[] = [];
    const res = await recoverCatalogIds(
      [
        track(0, { playParamsCatalogId: "111" }),
        track(1, { playParamsCatalogId: "999" }),
      ],
      {
        fetchSongs: async () => [song("111")],
        searchSongs: async (term) => {
          terms.push(term);
          return [song("7")];
        },
      },
    );
    assert.equal(terms.length, 1, "only the unconfirmed track searches");
    assert.deepEqual(
      res.recovered.map((r) => [r.key, r.method, r.appleId]),
      [
        [0, "playParams", "111"],
        [1, "search", "7"],
      ],
    );
  }
  {
    // searchSongs throwing leaves track unrecovered, call still resolves
    const logs: string[] = [];
    const res = await recoverCatalogIds([track(0)], {
      fetchSongs: async () => [],
      searchSongs: async () => {
        throw new Error("Apple Music API 429 on /catalog/gb/search");
      },
      log: (l) => logs.push(l),
    });
    assert.deepEqual(res.recovered, []);
    assert.deepEqual(
      res.unrecovered.map((t) => t.key),
      [0],
    );
    assert.ok(logs.some((l) => l.includes("429")));
  }
  {
    // no confident match leaves it unrecovered
    const res = await recoverCatalogIds([track(0)], {
      fetchSongs: async () => [],
      searchSongs: async () => [song("9", { artistName: "The Bates" })],
    });
    assert.deepEqual(res.recovered, []);
    assert.equal(res.unrecovered.length, 1);
  }

  console.log("apple-catalog-match.test.ts: all assertions passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
