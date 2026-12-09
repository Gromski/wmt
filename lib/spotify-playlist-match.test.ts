// spotify-playlist-match.test.ts — specification harness for
// lib/spotify-playlist-match.ts and lib/spotify-playlists.ts.
// Pure: no network, no DB. Runnable via `npx tsx lib/spotify-playlist-match.test.ts`.

import assert from "node:assert/strict";

import {
  artistSimilarity,
  isSpotifyId,
  type MatchedPair,
  matchSessionTracks,
  parseEmbedHtml,
  planSpotifyWrites,
  type SessionTrack,
  type SpotifyTrack,
  spotifyEmbedUrl,
  titleSimilarity,
} from "./spotify-playlist-match";
import { SPOTIFY_PLAYLIST_IDS } from "./spotify-playlists";

// Wraps an entity in a fake embed page. `<` is escaped the way Next.js does it
// so a title containing "</script>" cannot terminate the script element.
function embedPage(
  entity: unknown,
  attrs = 'id="__NEXT_DATA__" type="application/json"',
) {
  const json = JSON.stringify({
    props: { pageProps: { state: { data: { entity } } } },
  }).replace(/</g, "\\u003c");
  return `<html><head><script src="/x.js"></script><script ${attrs}>${json}</script></head><body></body></html>`;
}

const ID_A = "3MrRksHupTVEQ7YbA0FsZK";

function item(over: Record<string, unknown> = {}) {
  return {
    uri: `spotify:track:${ID_A}`,
    uid: "u1",
    title: "The Final Countdown",
    subtitle: "Europe",
    duration: 310333,
    entityType: "track",
    ...over,
  };
}

async function run() {
  assert.equal(isSpotifyId(ID_A), true);
  assert.equal(isSpotifyId("0".repeat(22)), true);
  assert.equal(isSpotifyId("a".repeat(21)), false);
  assert.equal(isSpotifyId("a".repeat(23)), false);
  assert.equal(isSpotifyId(`${"a".repeat(21)}-`), false);
  assert.equal(isSpotifyId(`${"a".repeat(21)}/`), false);
  assert.equal(isSpotifyId(`${"a".repeat(21)}?`), false);
  assert.equal(isSpotifyId(""), false);
  assert.equal(
    spotifyEmbedUrl("5rkZiFsgI8hf1cziUYRo3U"),
    "https://open.spotify.com/embed/playlist/5rkZiFsgI8hf1cziUYRo3U",
  );
  assert.throws(() => spotifyEmbedUrl("../x"));
  assert.throws(() => spotifyEmbedUrl(""));

  // SPOTIFY_PLAYLIST_IDS map
  {
    const keys = Object.keys(SPOTIFY_PLAYLIST_IDS).map(Number);
    assert.deepEqual(
      keys.sort((a, b) => a - b),
      Array.from({ length: 33 }, (_, i) => i + 1),
    );
    const values = Object.values(SPOTIFY_PLAYLIST_IDS);
    for (const v of values) assert.equal(isSpotifyId(v), true, v);
    assert.equal(new Set(values).size, 33);
    assert.equal(SPOTIFY_PLAYLIST_IDS[5], "5rkZiFsgI8hf1cziUYRo3U");
    assert.equal(SPOTIFY_PLAYLIST_IDS[33], "6WqdlLic9iWHQwgPYJddfX");
  }

  // parseEmbedHtml: happy path, in order, both attribute orders
  {
    const entity = {
      name: "Warwick Massive Tunage 5",
      trackList: [
        item(),
        item({
          uri: "spotify:track:0000000000000000000001",
          title: "Late Night Feelings",
          subtitle: "Mark Ronson, Lykke Li",
          duration: "n/a",
        }),
        item({
          uri: "spotify:track:0000000000000000000002",
          title: "No Duration",
          subtitle: "X",
          duration: undefined,
        }),
      ],
    };
    for (const attrs of [
      'id="__NEXT_DATA__" type="application/json"',
      'type="application/json" id="__NEXT_DATA__"',
    ]) {
      const p = parseEmbedHtml(embedPage(entity, attrs));
      assert.equal(p.name, "Warwick Massive Tunage 5");
      assert.equal(p.skipped, 0);
      assert.deepEqual(p.tracks, [
        {
          spotifyId: ID_A,
          title: "The Final Countdown",
          artist: "Europe",
          durationMs: 310333,
          index: 0,
        },
        {
          spotifyId: "0000000000000000000001",
          title: "Late Night Feelings",
          artist: "Mark Ronson, Lykke Li",
          durationMs: null,
          index: 1,
        },
        {
          spotifyId: "0000000000000000000002",
          title: "No Duration",
          artist: "X",
          durationMs: null,
          index: 2,
        },
      ]);
    }
  }

  // parseEmbedHtml: skipped items
  {
    const entity = {
      name: "n",
      trackList: [
        item({ entityType: "episode" }),
        item({ uri: "spotify:local:a:b:c:1" }),
        item({ uri: `spotify:track:${"a".repeat(21)}` }),
        item({ title: 5 }),
        item({ subtitle: null }),
        item(),
      ],
    };
    const p = parseEmbedHtml(embedPage(entity));
    assert.equal(p.skipped, 5);
    assert.equal(p.tracks.length, 1);
    assert.equal(p.tracks[0]?.index, 0);
  }

  // parseEmbedHtml: </script> inside a title
  {
    const p = parseEmbedHtml(
      embedPage({ name: "n", trackList: [item({ title: "a </script> b" })] }),
    );
    assert.equal(p.tracks[0]?.title, "a </script> b");
  }

  // parseEmbedHtml: failures never echo the page
  {
    const secret = "SECRET_BODY_MARKER";
    assert.throws(
      () => parseEmbedHtml(`<html>${secret}</html>`),
      (e: unknown) =>
        e instanceof Error &&
        e.message.includes("__NEXT_DATA__") &&
        !e.message.includes(secret),
    );
    assert.throws(
      () => parseEmbedHtml(`<script id="__NEXT_DATA__">{${secret}</script>`),
      (e: unknown) => e instanceof Error && !e.message.includes(secret),
    );
    assert.throws(() => parseEmbedHtml(embedPage(undefined)));
    assert.throws(() => parseEmbedHtml(embedPage({ name: "n" })));
    assert.throws(() =>
      parseEmbedHtml(embedPage({ name: "n", trackList: "nope" })),
    );
  }

  // titleSimilarity
  {
    const close = (a: string, b: string, want: number) =>
      assert.ok(Math.abs(titleSimilarity(a, b) - want) < 1e-9, `${a} | ${b}`);
    const high: Array<[string, string]> = [
      [
        "Life's What You Make It (1997 - Remaster)",
        "Life's What You Make It - 1997 Remaster",
      ],
      [
        "Absolute Beginners (Single Version) [2002 Remaster]",
        "Absolute Beginners - 2002 Remaster",
      ],
      ["Night Boat to Cairo (2009 Remaster)", "Night Boat to Cairo"],
      [
        "She\u2019s a Rainbow",
        "She\u2019s A Rainbow - Remastered 2017 / Stereo",
      ],
      [
        "The Sidewinder",
        "The Sidewinder - Remastered 1999/Rudy Van Gelder Edition",
      ],
      ["Roy's Scat (feat. Roy Ayers Ubiquity)", "Roy's Scat"],
    ];
    for (const [a, b] of high) {
      assert.ok(titleSimilarity(a, b) >= 0.95, `${a} | ${b}`);
      assert.ok(titleSimilarity(b, a) >= 0.95, `${b} | ${a}`);
    }
    close("Cooper's World", "Coopers World", 1);
    close("Fruit Cake", "Fruitcake", 1);
    close(
      "The Heat Is On (Soundtrack Version)",
      'The Heat Is On - From "Beverly Hills Cop" Soundtrack',
      0.85,
    );
    close("Kashmir (Live)", "Kashmir - Remaster", 0.85);
    close("Family", "Lives And Ladies", 0);
    assert.ok(titleSimilarity("Family", "A Family Christmas") < 0.85);
  }

  // artistSimilarity
  {
    const close = (a: string, b: string, want: number) =>
      assert.ok(Math.abs(artistSimilarity(a, b) - want) < 1e-9, `${a} | ${b}`);
    close("Mark Ronson", "Mark Ronson, Lykke Li", 1);
    close("Eurythmics", "Eurythmics, Annie Lennox, Dave Stewart", 1);
    close("The Fat White Family", "Fat White Family", 1);
    close("Earth, Wind & Fire", "Earth, Wind & Fire", 1);
    close("Fred Schneider & The Superions", "The Superions", 0.8);
    const dm = artistSimilarity('Damian "Jr. Gong" Marley', "Damian Marley");
    assert.ok(dm > 0.5 && dm < 0.8, String(dm));
    close("Family", "Jordan Rakei", 0);
  }

  // matchSessionTracks
  {
    let nextId = 1;
    const db = (
      position: number,
      title: string,
      artistName: string,
      durationMs: number | null,
      spotifyId: string | null = null,
    ): SessionTrack => ({
      trackId: nextId++,
      position,
      title,
      artistName,
      durationMs,
      spotifyId,
    });
    const sp = (
      index: number,
      title: string,
      artist: string,
      durationMs: number | null,
      spotifyId = `${String(index).padStart(22, "0")}`,
    ): SpotifyTrack => ({ spotifyId, title, artist, durationMs, index });

    // Confident cases.
    {
      const r = matchSessionTracks(
        [
          db(1, "Night Boat to Cairo (2009 Remaster)", "Madness", 211027),
          db(2, "Welcome to Jamrock", 'Damian "Jr. Gong" Marley', 213280),
          db(3, "The Heat Is On (Soundtrack Version)", "Glenn Frey", 225507),
        ],
        [
          sp(0, "Night Boat to Cairo", "Madness", 213840),
          sp(1, "Welcome To Jamrock", "Damian Marley", 213280),
          sp(
            2,
            'The Heat Is On - From "Beverly Hills Cop" Soundtrack',
            "Glenn Frey",
            227800,
          ),
        ],
      );
      assert.equal(r.matched.length, 3);
      assert.deepEqual(
        r.matched.map((m) => m.status),
        ["confident", "confident", "confident"],
      );
      assert.deepEqual(r.spotifyOnly, []);
      assert.deepEqual(r.appleOnly, []);
    }

    // Duration gate: same title, 29s apart -> uncertain.
    {
      const r = matchSessionTracks(
        [db(1, "Kashmir (Live)", "Led Zeppelin", 546647)],
        [sp(0, "Kashmir - Remaster", "Led Zeppelin", 517125)],
      );
      assert.equal(r.matched.length, 1);
      assert.equal(r.matched[0]?.status, "uncertain");
    }

    // Same title, unrelated artist -> matched, uncertain, 0.6; below 0.5 never.
    {
      const r = matchSessionTracks(
        [db(1, "Teardrops", "Womack & Womack", null)],
        [sp(0, "Teardrops", "The Bee Gees", null)],
      );
      assert.equal(r.matched.length, 1);
      assert.equal(r.matched[0]?.status, "uncertain");
      assert.ok(Math.abs((r.matched[0]?.score ?? 0) - 0.6) < 1e-9);
      assert.equal(r.matched[0]?.durationDeltaMs, null);

      const none = matchSessionTracks(
        [db(1, "Alpha", "Beta", 1000)],
        [sp(0, "Gamma", "Delta", 1000)],
      );
      assert.equal(none.matched.length, 0);
      assert.equal(none.spotifyOnly.length, 1);
      assert.equal(none.appleOnly.length, 1);
    }

    // Session 15 fixture.
    {
      const r = matchSessionTracks(
        [
          db(1, "Grizzly Bear", "Angus & Julia Stone", 248526),
          db(2, "Lives And Ladies", "Family", 391520),
          db(3, "Family", "Jordan Rakei", 207987),
          db(4, "Fruit Cake", "Fred Schneider & The Superions", null),
        ],
        [
          sp(0, "Grizzly Bear", "Angus & Julia Stone", 248520),
          sp(1, "A Family Christmas", "Tae Love, Tae Love & Kids", 214649),
          sp(2, "Lives And Ladies", "Family", 391520),
          sp(3, "Family", "Jordan Rakei", 207986),
          sp(4, "Back Door Santa", "Clarence Carter", 136466),
        ],
      );
      assert.equal(r.matched.length, 3);
      for (const m of r.matched) {
        assert.equal(m.status, "confident");
        assert.equal(m.db.title, m.spotify.title);
      }
      assert.deepEqual(
        r.spotifyOnly.map((t) => t.title),
        ["A Family Christmas", "Back Door Santa"],
      );
      assert.deepEqual(
        r.appleOnly.map((t) => t.title),
        ["Fruit Cake"],
      );
    }

    // Duplicates, both directions.
    {
      const r = matchSessionTracks(
        [db(1, "Africa", "Toto", 295282), db(3, "Africa", "Toto", 295282)],
        [sp(0, "Africa", "TOTO", 295282)],
      );
      assert.equal(r.matched.length, 1);
      assert.equal(r.matched[0]?.db.position, 1);
      assert.deepEqual(
        r.appleOnly.map((t) => t.position),
        [3],
      );

      const m = matchSessionTracks(
        [db(1, "Africa", "Toto", 295282)],
        [sp(0, "Africa", "TOTO", 295282), sp(1, "Africa", "TOTO", 295282)],
      );
      assert.equal(m.matched[0]?.spotify.index, 0);
      assert.deepEqual(
        m.spotifyOnly.map((t) => t.index),
        [1],
      );
    }

    // Empty sides and determinism.
    {
      const one = [sp(0, "Africa", "TOTO", 1), sp(1, "Zed", "Q", 2)];
      const e1 = matchSessionTracks([], one);
      assert.deepEqual(e1.spotifyOnly, one);
      assert.equal(e1.matched.length, 0);
      const dbOne = [db(1, "Africa", "Toto", 1)];
      const e2 = matchSessionTracks(dbOne, []);
      assert.deepEqual(e2.appleOnly, dbOne);
      assert.deepEqual(
        matchSessionTracks(dbOne, one),
        matchSessionTracks(dbOne, one),
      );
    }
  }

  // planSpotifyWrites
  {
    const pair = (
      existing: string | null,
      proposed: string,
      status: "confident" | "uncertain" = "confident",
    ): MatchedPair => ({
      db: {
        trackId: 7,
        position: 2,
        title: "T",
        artistName: "A",
        durationMs: 1000,
        spotifyId: existing,
      },
      spotify: {
        spotifyId: proposed,
        title: "T",
        artist: "A",
        durationMs: 1000,
        index: 0,
      },
      title: 1,
      artist: 1,
      score: 1,
      durationDeltaMs: 0,
      status,
    });
    const NEW_ID = "1".repeat(22);
    const OLD_ID = "2".repeat(22);

    const fresh = planSpotifyWrites([pair(null, NEW_ID)], { force: false });
    assert.deepEqual(fresh.writes, [{ trackId: 7, spotifyId: NEW_ID }]);
    assert.equal(fresh.alreadySet, 0);

    const same = planSpotifyWrites([pair(NEW_ID, NEW_ID)], { force: false });
    assert.deepEqual(same.writes, []);
    assert.equal(same.alreadySet, 1);
    assert.deepEqual(same.conflicts, []);

    const diff = planSpotifyWrites([pair(OLD_ID, NEW_ID)], { force: false });
    assert.deepEqual(diff.writes, []);
    assert.deepEqual(diff.conflicts, [
      { trackId: 7, position: 2, existing: OLD_ID, proposed: NEW_ID },
    ]);
    const forced = planSpotifyWrites([pair(OLD_ID, NEW_ID)], { force: true });
    assert.deepEqual(forced.writes, [{ trackId: 7, spotifyId: NEW_ID }]);
    assert.equal(forced.conflicts.length, 1);

    for (const force of [false, true]) {
      const unc = planSpotifyWrites([pair(null, NEW_ID, "uncertain")], {
        force,
      });
      assert.deepEqual(unc.writes, []);
      assert.equal(unc.uncertain, 1);
      const bad = planSpotifyWrites([pair(null, "short")], { force });
      assert.deepEqual(bad.writes, []);
    }
  }

  console.log("spotify-playlist-match.test.ts: all assertions passed");
}

run();
