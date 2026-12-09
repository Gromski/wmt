// spotify-playlist-match.test.ts — specification harness for
// lib/spotify-playlist-match.ts and lib/spotify-playlists.ts.
// Pure: no network, no DB. Runnable via `npx tsx lib/spotify-playlist-match.test.ts`.

import assert from "node:assert/strict";

import {
  isSpotifyId,
  parseEmbedHtml,
  spotifyEmbedUrl,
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

  console.log("spotify-playlist-match.test.ts: all assertions passed");
}

run();
