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

  // R2: one leading article is ignored in both keys
  assert.equal(titleKeys("The Magic Number").exact, "magic number");
  assert.equal(titleKeys("The Magic Number (Remastered)").core, "magic number");
  assert.equal(titleKeys("A Day in the Life").exact, "day in the life");
  assert.equal(
    titleKeys("An Englishman in New York").exact,
    "englishman in new york",
  );
  assert.equal(
    titleKeys("Magic Number").exact,
    titleKeys("The Magic Number").exact,
  );

  // ── artistsMatch ──────────────────────────────────────────────────────
  // R3: same credited names in a different order
  assert.equal(
    artistsMatch(
      "Black Thought & Danger Mouse",
      "Danger Mouse & Black Thought",
    ),
    true,
  );
  assert.equal(
    artistsMatch(
      "Black Thought & Danger Mouse",
      "Danger Mouse & Black Thoughts",
    ),
    false,
  );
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
      pickCatalogMatch(lib, [song("1", { durationInMillis: 299000 })])?.song.id,
      "1",
      "6s away accepted for exact title (R1: 30s tolerance)",
    );
    assert.equal(
      pickCatalogMatch(lib, [song("1", { durationInMillis: 330000 })]),
      null,
      "37s away rejected even for exact title",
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

  // ── pickCatalogMatch: known misses (quick 261207-kpa, gb probe data) ──
  {
    // R1: exact title + artist, 11.6s longer on Apple
    const lib = {
      title: "Hurt You So (S&M Mix)",
      artistName: "Jonny L",
      albumName: "Warehouse Anthems",
      durationMs: 347813,
    };
    const cands = [
      song("1646571036", {
        name: "Hurt You So",
        artistName: "Jonny L",
        albumName: "Hurt You So - EP",
        durationInMillis: 315007,
      }),
      song("1646571038", {
        name: "Hurt You So (S&M Mix)",
        artistName: "Jonny L",
        albumName: "Hurt You So - EP",
        durationInMillis: 359413,
      }),
      song("1680615391", {
        name: "Hurt You So (S&M Mix) [Mixed]",
        artistName: "Jonny L",
        albumName:
          "Big Fish Little Fish: Mark XTC at One Night Records, London Bridge, Oct 31, 2021 (DJ Mix)",
        durationInMillis: 221948,
      }),
      song("1714872758", {
        name: "Hurt You So (Garage Mix)",
        artistName: "Grant Nelson & Lynsey Moore",
        durationInMillis: 303104,
      }),
    ];
    const m = pickCatalogMatch(lib, cands);
    assert.equal(m?.song.id, "1646571038");
    assert.equal(m?.tier, "exact");
    assert.equal(
      pickCatalogMatch(lib, [cands[2]]),
      null,
      "[Mixed] DJ-mix never matches a track without the marker",
    );
    // core tier keeps the 5s tolerance
    assert.equal(
      pickCatalogMatch(
        {
          ...lib,
          title: "Hurt You So (Remastered) (S&M Mix)",
          durationMs: 347813,
        },
        [
          song("9", {
            name: "Hurt You So (S&M Mix)",
            artistName: "Jonny L",
            durationInMillis: 359413,
          }),
        ],
      ),
      null,
      "core tier still capped at 5s",
    );
  }
  {
    // R2: leading "The"
    const lib = {
      title: "Magic Number",
      artistName: "De La Soul",
      albumName: "3 Feet High And Rising",
      durationMs: 196402,
    };
    const cands = [
      song("6828210502", {
        name: "Mama Gave Birth to the Soul Children (feat. De La Soul) [2026 Remaster]",
        artistName: "Queen Latifah",
        durationInMillis: 265963,
      }),
      song("1664523638", {
        name: "The Magic Number",
        artistName: "De La Soul",
        albumName: "The Magic Number - Single",
        durationInMillis: 195884,
      }),
      song("1673853425", {
        name: "The Magic Number",
        artistName: "De La Soul",
        albumName: "3 Feet High and Rising",
        durationInMillis: 195884,
      }),
      song("1467297544", {
        name: "Magic Number",
        artistName: "B.o.B",
        albumName: "Magic Number - Single",
        durationInMillis: 220056,
      }),
    ];
    assert.equal(
      pickCatalogMatch(lib, cands)?.song.id,
      "1673853425",
      "album preferred",
    );
  }
  {
    // R3: artist order swapped
    const lib = {
      title: "Strangers (feat. A$AP Rocky and Run the Jewels)",
      artistName: "Black Thought & Danger Mouse",
      albumName: "Cheat Codes",
      durationMs: 248000,
    };
    const cands = [
      song("1555176337", {
        name: "Dostoyevsky (feat. Rapsody)",
        artistName: "Black Thought",
        durationInMillis: 233868,
      }),
      song("1667056601", {
        name: "Strangers (feat. A$AP Rocky and Run The Jewels) [Mixed]",
        artistName: "Black Thought & Danger Mouse",
        albumName: "Contact: DJ Quietstorm (DJ Mix)",
        durationInMillis: 294325,
      }),
      song("1733885277", {
        name: "Strangers (feat. A$AP Rocky and Run the Jewels)",
        artistName: "Danger Mouse & Black Thought",
        albumName: "Cheat Codes",
        durationInMillis: 248000,
      }),
      song("6794391803", {
        name: "Strangers (feat. A$AP Rocky and Run The Jewels)",
        artistName: "Danger Mouse & Black Thought",
        albumName: "Cheat Codes",
        durationInMillis: 248000,
      }),
    ];
    assert.equal(pickCatalogMatch(lib, cands)?.song.id, "1733885277");
  }
  {
    // R4: album-anchored (title differs, same album + duration)
    const lib = {
      title: "Blake's 7",
      artistName: "Mark Ayres",
      albumName: "Cult TV Themes, Vol. 1",
      durationMs: 266720,
    };
    const cands = [
      song("1657258354", {
        name: "Blake's Seven",
        artistName: "Mark Ayres",
        albumName: "Great British TV Themes",
        durationInMillis: 266747,
      }),
      song("1657260044", {
        name: "Blake's Seven",
        artistName: "Mark Ayres",
        albumName: "100 Greatest TV Themes Vol. 2",
        durationInMillis: 267267,
      }),
      song("1749995155", {
        name: 'Main Theme (From "Blake\u2019s 7")',
        artistName: "Mark Ayres",
        albumName: "Cult TV Themes, Vol. 1",
        durationInMillis: 266720,
      }),
      song("273517126", {
        name: "Blake's 7",
        artistName: "The London Theatre Orchestra",
        albumName: "Sci-Fi Themes",
        durationInMillis: 149693,
      }),
    ];
    const m = pickCatalogMatch(lib, cands);
    assert.equal(m?.song.id, "1749995155");
    assert.equal(m?.tier, "album");
    // album tier needs the same album, a different one is not enough
    assert.equal(pickCatalogMatch(lib, cands.slice(0, 2)), null);
    // ...and a duration within 1s
    assert.equal(
      pickCatalogMatch(lib, [
        song("5", {
          name: "Main Theme",
          artistName: "Mark Ayres",
          albumName: "Cult TV Themes, Vol. 1",
          durationInMillis: 268000,
        }),
      ]),
      null,
    );
    // ...and an unknown duration disables it
    assert.equal(
      pickCatalogMatch({ ...lib, durationMs: null }, [cands[2]]),
      null,
    );
    // lowest preference: an exact title match wins over an album-anchored one
    assert.equal(
      pickCatalogMatch(lib, [
        cands[2],
        song("77", {
          name: "Blake's 7",
          artistName: "Mark Ayres",
          albumName: "Other",
          durationInMillis: 266000,
        }),
      ])?.song.id,
      "77",
    );
  }
  {
    // R5/R6: YouTube fallback, no duration, exact title only
    const lib = {
      title: "Open Book",
      artistName: "Prince",
      albumName: null,
      durationMs: null,
    };
    const cands = [
      song("1044666640", {
        name: "Open Book",
        artistName: "Prince Malachi",
        durationInMillis: 237933,
      }),
      song("1703959173", {
        name: "Open Book",
        artistName: "Prince",
        albumName: "Diamonds And Pearls (Super Deluxe Edition)",
        durationInMillis: 299455,
      }),
    ];
    assert.equal(pickCatalogMatch(lib, cands)?.song.id, "1703959173");
  }
  {
    // R6: compact title equality + artist subset (no duration)
    const lib = {
      title: "Fruit Cake",
      artistName: "Fred Schneider & The Superions",
      albumName: null,
      durationMs: null,
    };
    const cands = [
      song("6833185467", {
        name: "Fruitcake (Dave Aude Remix)",
        artistName: "Lisa & Dawn, Fred Schneider & The Superions",
        durationInMillis: 168748,
      }),
      song("1538493855", {
        name: "Fruitcake",
        artistName: "The Superions",
        albumName: "Destination... Christmas!",
        durationInMillis: 215960,
      }),
      song("509716563", {
        name: "Fruit Cake",
        artistName: "The Brand New Heavies",
        durationInMillis: 118760,
      }),
    ];
    const m = pickCatalogMatch(lib, cands);
    assert.equal(m?.song.id, "1538493855");
    assert.equal(m?.tier, "exact");
    // subset rule is not available once a duration is known
    assert.equal(
      pickCatalogMatch({ ...lib, durationMs: 215960 }, [cands[1]]),
      null,
    );
    // subset rule never applies to the core tier
    assert.equal(
      pickCatalogMatch(
        { ...lib, title: "Fruitcake (Remastered)", durationMs: null },
        [cands[1]],
      ),
      null,
    );
  }

  // ── pickCatalogMatch: known-unrecoverable stay unmatched ──────────────
  {
    const yeke = {
      title: "Yeke Yeke (Hardfloor Mix)",
      artistName: "Mory Kant\u00e9",
      albumName: "Pacha Ibiza Dance Anthems",
      durationMs: 384000,
    };
    const mixed = [
      song("1709022626", {
        name: "Yeke Yeke (Hardfloor Mix) [Mixed]",
        artistName: "Mory Kant\u00e9",
        albumName: "DGTL: Theo Kottis at ADE 2021 (DJ Mix)",
        durationInMillis: 281730,
      }),
      song("1638244620", {
        name: "Yeke Yeke (Hardfloor Remix) [Mixed]",
        artistName: "Mory Kant\u00e9",
        albumName: "Ready Steady Go: Ibiza 1987 (DJ Mix)",
        durationInMillis: 241932,
      }),
      song("1880392999", {
        name: "Yeke Yeke (Hardfloor Remix) [Mixed]",
        artistName: "Mory Kant\u00e9",
        albumName: "Saturday Night, Vol. 4 (DJ Mix)",
        durationInMillis: 379646,
      }),
      song("1614741086", {
        name: "Yeke Yeke (Hardfloor Edit)",
        artistName: "Mory Kant\u00e9",
        albumName: "Rave Classics",
        durationInMillis: 236964,
      }),
    ];
    assert.equal(pickCatalogMatch(yeke, mixed), null, "Yeke Yeke");
    // even a [Mixed] whose title text equals ours is refused
    assert.equal(
      pickCatalogMatch({ ...yeke, title: "Yeke Yeke" }, [
        song("8", {
          name: "Yeke Yeke [Mixed]",
          artistName: "Mory Kant\u00e9",
          albumName: "Some Mix (DJ Mix)",
          durationInMillis: 384000,
        }),
      ]),
      null,
    );
  }
  {
    const lib = {
      title: "\u0412\u0435\u0441\u043d\u0430",
      artistName: "DakhaBrakha",
      albumName: "\u041d\u0430 \u043c\u0435\u0436i",
      durationMs: 468067,
    };
    assert.equal(
      pickCatalogMatch(lib, [
        song("878164474", {
          name: "\u0412\u0435\u0441\u043d\u0430 \u0447\u0456\u043b\u0456",
          artistName: "DakhaBrakha",
          albumName: "\u042f\u0433\u0443\u0434\u043a\u0438",
          durationInMillis: 574827,
        }),
        song("1884607941", {
          name: "Khyma",
          artistName: "DakhaBrakha",
          albumName: "Alambari",
          durationInMillis: 425467,
        }),
      ]),
      null,
    );
  }
  {
    const lib = {
      title: "Walls of Jerusalem (Remastered)",
      artistName: "Yabby You",
      albumName: "Yabby You Chant Down Babylon Kingdom (Remastered Deluxe)",
      durationMs: 225052,
    };
    assert.equal(
      pickCatalogMatch(lib, [
        song("1459409839", {
          name: "Walls of Jerusalem (Yabby You Meets King Tubby)",
          artistName: "Yabby You & King Tubby",
          albumName: "The Walls of Jerusalem",
          durationInMillis: 221379,
        }),
        song("370452720", {
          name: "Walls of Jerusalem",
          artistName: "Carolyn Hyde",
          albumName: "He Will Appear",
          durationInMillis: 220410,
        }),
      ]),
      null,
    );
  }
  {
    const lib = {
      title: "Inspiration (feat. Arnold Jarvis)",
      artistName: "Kerri Chandler",
      albumName: "House Classics V (Presented by Harley & Muscle)",
      durationMs: 372909,
    };
    assert.equal(
      pickCatalogMatch(lib, [
        song("1589353851", {
          name: "Inspiration (feat. Arnold Jarvis) [Mixed]",
          artistName: "Kerri Chandler",
          albumName:
            "Boiler Room: Space Ghost in Los Angeles, Sep 25, 2021 (DJ Mix)",
          durationInMillis: 181097,
        }),
        song("1754416630", {
          name: "Inspiration (feat. Arnold Jarvis) [Mixed]",
          artistName: "Kerri Chandler",
          albumName:
            "Freerange Records, In The Mix 024: Ralph Session (DJ Mix)",
          durationInMillis: 333801,
        }),
        song("1698163011", {
          name: "Music Is My Friend (Kerri Chandler Remaster)",
          artistName: "Kerri Chandler & Arnold Jarvis",
          albumName: "Crate Digging",
          durationInMillis: 314700,
        }),
      ]),
      null,
    );
  }
  {
    // Tom Tom Club: only a different track shows in the gb catalog
    const lib = {
      title: "Under the Boardwalk",
      artistName: "Tom Tom Club",
      albumName: "Tom Tom Club (Deluxe Version)",
      durationMs: 346640,
    };
    assert.equal(
      pickCatalogMatch(lib, [
        song("6825856803", {
          name: "Have You Ever Seen The Rain",
          artistName: "Johnny Reid",
          albumName: "Under the Boardwalk - Single",
          durationInMillis: 193520,
        }),
        song("59403251", {
          name: "Under the Boardwalk",
          artistName: "The Drifters",
          albumName: "Under the Boardwalk",
          durationInMillis: 161960,
        }),
      ]),
      null,
    );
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

  {
    // YouTube-fallback shaped track: no duration, no album, search-only
    const res = await recoverCatalogIds(
      [
        track(0, {
          title: "Open Book",
          artistName: "Prince",
          albumName: null,
          durationMs: null,
        }),
        track(1, {
          title: "Rollers Music",
          artistName: "MA2",
          albumName: null,
          durationMs: null,
        }),
      ],
      {
        fetchSongs: async () => [],
        searchSongs: async (term) =>
          term.startsWith("Open Book")
            ? [
                song("1703959173", {
                  name: "Open Book",
                  artistName: "Prince",
                  albumName: "Diamonds And Pearls (Super Deluxe Edition)",
                  durationInMillis: 299455,
                }),
              ]
            : [song("1", { name: "In da Club", artistName: "50 Cent" })],
      },
    );
    assert.deepEqual(
      res.recovered.map((r) => [r.key, r.method, r.appleId]),
      [[0, "search", "1703959173"]],
    );
    assert.deepEqual(
      res.unrecovered.map((t) => t.key),
      [1],
    );
  }

  console.log("apple-catalog-match.test.ts: all assertions passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
