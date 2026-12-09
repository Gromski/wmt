// release.test.ts — specification harness for lib/release.ts: rounds and
// sides, per-round prompts, the arm walk, position lines, listen links and
// liner-note lines. Pure, no DOM. Runnable directly via
// `npx tsx lib/release.test.ts`; exits 1 if any case fails.

import assert from "node:assert/strict";

import {
  armDegrees,
  groupRounds,
  linerNoteLines,
  listenLink,
  playlistLink,
  positionLine,
  roundPrompts,
} from "./release";

const failures: string[] = [];
function test(name: string, fn: () => void) {
  try {
    fn();
  } catch (e) {
    failures.push(name);
    console.error(`FAIL: ${name}\n${e instanceof Error ? e.message : e}\n`);
  }
}

const picks = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ position: i + 1 }));

test("groupRounds: 16 tracks, roundSize 4 -> 4 rounds of 4", () => {
  const g = groupRounds(picks(16), 4);
  assert.deepEqual(
    g.map((x) => x.label),
    ["ROUND 1", "ROUND 2", "ROUND 3", "ROUND 4"],
  );
  assert.deepEqual(
    g.map((x) => x.tracks.length),
    [4, 4, 4, 4],
  );
  assert.deepEqual(
    g.map((x) => x.round),
    [1, 2, 3, 4],
  );
  assert.equal(g[1].tracks[0].position, 5);
});

test("groupRounds: 17 tracks -> 4 rounds + a BONUS group holding position 17", () => {
  const g = groupRounds(picks(17), 4);
  assert.equal(g.length, 5);
  assert.equal(g[4].label, "BONUS");
  assert.equal(g[4].round, null);
  assert.deepEqual(
    g[4].tracks.map((t) => t.position),
    [17],
  );
});

test("groupRounds: BONUS keeps every extra pick (E1, E2)", () => {
  const g = groupRounds(picks(18), 4);
  assert.deepEqual(
    g[4].tracks.map((t) => t.position),
    [17, 18],
  );
});

test("groupRounds: roundSize 3 and 12 tracks -> 4 rounds of 3", () => {
  const g = groupRounds(picks(12), 3);
  assert.equal(g.length, 4);
  assert.deepEqual(
    g.map((x) => x.tracks.length),
    [3, 3, 3, 3],
  );
});

test("groupRounds: 15 tracks, roundSize 4 -> 4 rounds, the last holding 3", () => {
  const g = groupRounds(picks(15), 4);
  assert.equal(g.length, 4);
  assert.equal(g[3].tracks.length, 3);
});

test("groupRounds: 4 tracks -> 1 round", () => {
  const g = groupRounds(picks(4), 4);
  assert.equal(g.length, 1);
  assert.equal(g[0].label, "ROUND 1");
});

test("groupRounds: unordered input is grouped by position", () => {
  const g = groupRounds([{ position: 5 }, { position: 1 }], 4);
  assert.deepEqual(
    g.map((x) => x.tracks.map((t) => t.position)),
    [[1], [5]],
  );
});

test("roundPrompts: numbered theme with a lead -> 4 prompts", () => {
  assert.deepEqual(
    roundPrompts(
      "Complete Nonsense. 1. A band with a number in the name 2. A song with a colour 3. An animal 4. A place.",
      4,
    ),
    [
      "A band with a number in the name",
      "A song with a colour",
      "An animal",
      "A place",
    ],
  );
});

test("roundPrompts: numbered theme starting at 1) works too", () => {
  assert.deepEqual(roundPrompts("1) Mammal 2) Bird 3) Reptile 4) Fish", 4), [
    "Mammal",
    "Bird",
    "Reptile",
    "Fish",
  ]);
});

test("roundPrompts: a comma list of 4 parts with 4 rounds -> 4 prompts", () => {
  assert.deepEqual(
    roundPrompts("Soul from the 60s, disco from the 70s, funk, house", 4),
    ["Soul from the 60s", "disco from the 70s", "funk", "house"],
  );
});

test("roundPrompts: ' and ' and ';' split like commas", () => {
  assert.deepEqual(roundPrompts("rock; pop; jazz and blues", 4), [
    "rock",
    "pop",
    "jazz",
    "blues",
  ]);
});

test("roundPrompts: part count != rounds -> null", () => {
  assert.equal(roundPrompts("one, two, three", 4), null);
  assert.equal(roundPrompts("one, two, three, four, five", 4), null);
});

test("roundPrompts: any part over 140 chars -> null", () => {
  const long = "x".repeat(141);
  assert.equal(roundPrompts(`a, b, c, ${long}`, 4), null);
  assert.deepEqual(roundPrompts(`a, b, c, ${"x".repeat(140)}`, 4)?.length, 4);
});

test("roundPrompts: parentheses do not split", () => {
  assert.deepEqual(
    roundPrompts("rock (loud, fast), pop, jazz (cool, smooth), blues", 4),
    ["rock (loud, fast)", "pop", "jazz (cool, smooth)", "blues"],
  );
});

test("roundPrompts: zero rounds -> null", () => {
  assert.equal(roundPrompts("", 0), null);
});

test("armDegrees: walks 31 -> 51 across the picks", () => {
  assert.equal(armDegrees(0, 16), 31);
  assert.equal(armDegrees(15, 16), 51);
  assert.equal(armDegrees(0, 1), 31);
  assert.equal(armDegrees(5, 11), 41);
});

test("positionLine: sides and rounds", () => {
  assert.equal(positionLine(0, 16, 1, 4), "A1 · ROUND 1 · TRACK 1 OF 16");
  assert.equal(positionLine(15, 16, 16, 4), "D4 · ROUND 4 · TRACK 16 OF 16");
  assert.equal(positionLine(11, 12, 12, 3), "D3 · ROUND 4 · TRACK 12 OF 12");
});

test("positionLine: a bonus pick reads E1 · BONUS", () => {
  assert.equal(positionLine(16, 17, 17, 4), "E1 · BONUS · TRACK 17 OF 17");
});

test("listenLink: numeric appleId -> Apple gb URL", () => {
  assert.deepEqual(listenLink({ appleId: "1440857781", youtubeUrl: null }), {
    kind: "apple",
    label: "Listen on Apple Music",
    href: "https://music.apple.com/gb/song/1440857781",
  });
});

test("listenLink: non-numeric appleId is never an Apple link", () => {
  assert.equal(
    listenLink({ appleId: "javascript:alert(1)", youtubeUrl: null }),
    null,
  );
  assert.equal(listenLink({ appleId: "123/../x", youtubeUrl: null }), null);
});

test("listenLink: https youtube hosts on the allow-list are accepted", () => {
  for (const url of [
    "https://www.youtube.com/watch?v=abc",
    "https://youtube.com/watch?v=abc",
    "https://youtu.be/abc",
    "https://music.youtube.com/watch?v=abc",
  ]) {
    const l = listenLink({ appleId: null, youtubeUrl: url });
    assert.equal(l?.kind, "youtube", url);
    assert.equal(l?.label, "Listen on YouTube");
    assert.ok(l?.href.startsWith("https://"));
  }
});

test("listenLink: unsafe or foreign youtube URLs are rejected", () => {
  for (const url of [
    "http://www.youtube.com/watch?v=abc",
    "javascript:alert(1)",
    "https://evil.example/watch?v=abc",
    "https://youtube.com.evil.example/x",
    "https://www.youtube.com@evil.example/x",
    "not a url",
    "",
  ]) {
    assert.equal(listenLink({ appleId: null, youtubeUrl: url }), null, url);
  }
});

test("listenLink: neither id nor url -> null; Apple wins when both exist", () => {
  assert.equal(listenLink({ appleId: null, youtubeUrl: null }), null);
  assert.equal(
    listenLink({ appleId: "42", youtubeUrl: "https://youtu.be/abc" })?.kind,
    "apple",
  );
});

const SP = "3NGZlzsHHwo4afuvxy8BVB";

test("listenLink: preference spotify picks the Spotify track link", () => {
  const input = { appleId: "42", spotifyId: SP, youtubeUrl: null };
  assert.deepEqual(listenLink(input, "spotify"), {
    kind: "spotify",
    label: "Listen on Spotify",
    href: `https://open.spotify.com/track/${SP}`,
  });
  assert.deepEqual(listenLink(input, "apple"), {
    kind: "apple",
    label: "Listen on Apple Music",
    href: "https://music.apple.com/gb/song/42",
  });
  // No second argument behaves as today: Apple.
  assert.equal(listenLink(input)?.kind, "apple");
});

test("listenLink: the preferred platform falls back to the other", () => {
  assert.equal(
    listenLink({ appleId: "42", spotifyId: null, youtubeUrl: null }, "spotify")
      ?.kind,
    "apple",
  );
  assert.equal(
    listenLink(
      { appleId: null, spotifyId: SP, youtubeUrl: "https://youtu.be/abc" },
      "apple",
    )?.kind,
    "spotify",
  );
});

test("listenLink: no valid Apple or Spotify id -> YouTube for both", () => {
  const input = {
    appleId: "nope",
    spotifyId: "short",
    youtubeUrl: "https://youtu.be/abc",
  };
  assert.equal(listenLink(input, "apple")?.kind, "youtube");
  assert.equal(listenLink(input, "spotify")?.kind, "youtube");
  const none = { appleId: null, spotifyId: null, youtubeUrl: null };
  assert.equal(listenLink(none, "apple"), null);
  assert.equal(listenLink(none, "spotify"), null);
});

test("listenLink: malformed Spotify ids never become links", () => {
  for (const id of [
    "javascript:alert(1)",
    SP.slice(0, 21),
    `${SP}A`,
    "3NGZlzsHHwo4afuvxy8BV/",
    "3NGZlzsHHwo4afuvxy8B-V",
    "",
    null,
  ]) {
    assert.equal(
      listenLink({ appleId: null, spotifyId: id, youtubeUrl: null }, "spotify"),
      null,
      String(id),
    );
  }
});

test("playlistLink: a Spotify playlist id -> open.spotify.com playlist link", () => {
  assert.deepEqual(
    playlistLink({ spotifyPlaylistId: "01ZTM0vzLk5RtB8GtPBOl0" }),
    {
      kind: "spotify",
      label: "Open playlist on Spotify",
      href: "https://open.spotify.com/playlist/01ZTM0vzLk5RtB8GtPBOl0",
    },
  );
});

test("playlistLink: missing, Apple library or malformed ids -> null", () => {
  for (const id of [
    null,
    "",
    "p.ZxzRC4b0G8E",
    "javascript:alert(1)",
    "01ZTM0vzLk5RtB8GtPBOl",
  ]) {
    assert.equal(playlistLink({ spotifyPlaylistId: id }), null, String(id));
  }
});

test("linerNoteLines: one line per picker in pick order", () => {
  const t = (
    initials: string,
    pickerName: string,
    artistName: string,
    durationMs: number | null,
  ) => ({ initials, pickerName, artistName, durationMs });
  const lines = linerNoteLines(
    [
      t("JS", "Jon Slade", "Aretha", 180000),
      t("MW", "Mark Wright", "Prince", 240000),
      t("JS", "Jon Slade", "Aretha", 200000),
      t("JS", "Jon Slade", "Chic", 190000),
      t("JS", "Jon Slade", "Sade", 210000),
      t("JS", "Jon Slade", "Nina", null),
    ],
    ["MW", "JS"],
  );
  assert.equal(lines.length, 2);
  assert.deepEqual(lines[0], {
    initials: "MW",
    name: "Mark",
    picks: 1,
    minutes: 4,
    artists: ["Prince"],
  });
  assert.equal(lines[1].initials, "JS");
  assert.equal(lines[1].picks, 5);
  assert.equal(lines[1].minutes, 13); // 780000ms; the null duration adds nothing
  assert.deepEqual(lines[1].artists, ["Aretha", "Chic", "Sade"]);
});

if (failures.length > 0) {
  console.error(`release.test.ts: ${failures.length} failing`);
  process.exit(1);
}
console.log("release.test.ts: all assertions passed");
