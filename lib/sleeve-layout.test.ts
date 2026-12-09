// sleeve-layout.test.ts — specification harness for lib/sleeve-layout.ts: the
// session builder, position labels, title wrapping/fitting and tile rules.
// Pure, no DOM. Runnable directly via `npx tsx lib/sleeve-layout.test.ts`.

import assert from "node:assert/strict";

import {
  buildSleeveSession,
  fitTitle,
  mosaicTracks,
  positionLabel,
  type SleeveInput,
  type SleeveTrack,
  tileTreatment,
  wrapWords,
} from "./sleeve-layout";
import { deriveSleeveTitle } from "./sleeve-title";

// Same fake metric the painter's measureText stands in for: width scales with
// characters and size.
const fakeMeasure = (text: string, size: number) => text.length * size * 0.6;
const SPINE = {
  width: 204,
  maxSize: 34,
  maxHeight: 58,
  maxLines: 2,
  minSize: 10,
};

function input(
  trackCount: number,
  pickers: (string | null)[],
  dateMs: number | null = Date.UTC(2024, 2, 12),
  sessionNumber = 3,
): SleeveInput {
  return {
    sessionNumber,
    theme: "Four card suits",
    dateMs,
    tracks: Array.from({ length: trackCount }, (_, i) => ({
      // Deliberately out of order: the builder sorts by position.
      position: trackCount - i,
      title: `Track ${trackCount - i}`,
      artistName: "Artist",
      initials: pickers[(trackCount - i - 1) % pickers.length],
      artworkUrl: null,
      youtubeUrl: null,
    })),
  };
}

function run() {
  // buildSleeveSession: 17 tracks keep trackCount 17 and all 17 tracks, while
  // the mosaic draws only the first 16.
  const seventeen = buildSleeveSession(input(17, ["MW", "JG", "JS", "IT"]));
  assert.equal(seventeen.trackCount, 17);
  assert.equal(seventeen.tracks.length, 17);
  assert.equal(mosaicTracks(seventeen).length, 16);
  assert.deepEqual(
    seventeen.tracks.map((t) => t.position),
    Array.from({ length: 17 }, (_, i) => i + 1),
    "tracks are sorted by position",
  );
  assert.deepEqual(seventeen.pickOrder, ["MW", "JG", "JS", "IT"]);
  assert.equal(seventeen.roundSize, 4);
  assert.equal(seventeen.catalogue, "WMT 003");
  assert.equal(seventeen.year, 2024);
  assert.equal(seventeen.dateLabel, "12 MAR 2024");
  assert.equal(seventeen.title, "Four card suits");

  // A 3-picker session (the S25 pattern): 3 pick-order squares, round size 3.
  const three = buildSleeveSession(input(12, ["MW", "JG", "IT"]));
  assert.equal(three.pickOrder.length, 3);
  assert.equal(three.roundSize, 3);

  // A short session keeps its real track count (S5 has 4, S32 has 12).
  assert.equal(
    buildSleeveSession(input(4, ["MW", "JG", "JS", "IT"])).trackCount,
    4,
  );

  // Unattributed slots do not enter the pick order; no pickers means round 4.
  const none = buildSleeveSession(input(4, [null]));
  assert.deepEqual(none.pickOrder, []);
  assert.equal(none.roundSize, 4);

  // Undated input: "DATE TBD", the fallback year, and no month line in a
  // prompt-first title.
  const undated = buildSleeveSession(input(4, ["MW"], null), 2025);
  assert.equal(undated.dateLabel, "DATE TBD");
  assert.equal(undated.year, 2025);
  assert.equal(
    deriveSleeveTitle("1. A tune", 17, null),
    "WMT 017",
    "prompt-first with no date has no second line",
  );

  // yearColors() throws for a year without a colour, so the build fails loudly.
  assert.throws(
    () => buildSleeveSession(input(4, ["MW"], Date.UTC(2027, 0, 10))),
    /No year colour defined for 2027/,
  );

  // youtube is true only for a non-empty link.
  const yt = buildSleeveSession({
    sessionNumber: 6,
    theme: "x",
    dateMs: Date.UTC(2023, 5, 1),
    tracks: [
      {
        position: 1,
        title: "a",
        artistName: "b",
        initials: "MW",
        artworkUrl: null,
        youtubeUrl: "https://youtu.be/x",
      },
      {
        position: 2,
        title: "c",
        artistName: "d",
        initials: "JG",
        artworkUrl: "https://is1-ssl.mzstatic.com/{w}x{h}bb.jpg",
        youtubeUrl: null,
      },
    ],
  });
  assert.equal(yt.tracks[0].youtube, true);
  assert.equal(yt.tracks[1].youtube, false);
  assert.equal(
    yt.tracks[1].artwork,
    "https://is1-ssl.mzstatic.com/{w}x{h}bb.jpg",
  );

  // WR-03 / T-05-40: buildSleeveSession is the read boundary for artwork. Only
  // mzstatic https templates with {w}/{h} survive; anything else is treated
  // like missing art.
  const GOOD = "https://is1-ssl.mzstatic.com/image/thumb/Music/x/{w}x{h}bb.jpg";
  const gated = (artworkUrl: string | null, youtubeUrl: string | null) =>
    buildSleeveSession({
      sessionNumber: 6,
      theme: "x",
      dateMs: Date.UTC(2023, 5, 1),
      tracks: [
        {
          position: 1,
          title: "a",
          artistName: "b",
          initials: "MW",
          artworkUrl,
          youtubeUrl,
        },
      ],
    });
  const good = gated(GOOD, null);
  assert.equal(good.tracks[0].artwork, GOOD, "a real template is kept");
  assert.equal(tileTreatment(good.tracks[0]), "art");
  for (const bad of [
    "https://evil.example/{w}x{h}bb.jpg",
    "http://is1-ssl.mzstatic.com/x/{w}x{h}bb.jpg",
    "https://is1-ssl.mzstatic.com@evil.example/{w}x{h}bb.jpg",
    "https://is1-ssl.mzstatic.com/x/{h}bb.jpg",
    "https://is1-ssl.mzstatic.com/x/{w}bb.jpg",
    "",
  ]) {
    const s = gated(bad, null);
    assert.equal(s.tracks[0].artwork, null, `rejected: ${bad}`);
    assert.equal(tileTreatment(s.tracks[0]), "missing");
  }
  assert.equal(
    tileTreatment(
      gated("https://evil.example/{w}x{h}.jpg", "https://youtu.be/x").tracks[0],
    ),
    "youtube",
    "a rejected template falls through to the youtube treatment",
  );
  // The gate touches only artwork.
  const g = gated("https://evil.example/{w}x{h}.jpg", null);
  const ok = gated(GOOD, null);
  assert.equal(g.trackCount, ok.trackCount);
  assert.deepEqual(g.pickOrder, ok.pickOrder);
  assert.equal(g.title, ok.title);
  assert.deepEqual(g.colors, ok.colors);

  // positionLabel: side letters by round, bonus side after the fourth round.
  assert.equal(positionLabel(1, 4), "A1");
  assert.equal(positionLabel(5, 4), "B1");
  assert.equal(positionLabel(16, 4), "D4");
  assert.equal(positionLabel(17, 4), "E1");
  assert.equal(positionLabel(18, 4), "E2");
  assert.equal(positionLabel(3, 3), "A3");
  assert.equal(positionLabel(4, 3), "B1");
  assert.equal(positionLabel(12, 3), "D3");
  assert.equal(positionLabel(13, 3), "E1");

  // tileTreatment: the four cases.
  const base: SleeveTrack = {
    position: 1,
    title: "t",
    artistName: "a",
    initials: "MW",
    artwork: null,
    youtube: false,
  };
  assert.equal(tileTreatment(undefined), "empty");
  assert.equal(tileTreatment({ ...base, artwork: "u{w}{h}" }), "art");
  assert.equal(tileTreatment({ ...base, youtube: true }), "youtube");
  assert.equal(tileTreatment(base), "missing");
  assert.equal(
    tileTreatment({ ...base, artwork: "u{w}{h}", youtube: true }),
    "art",
    "artwork wins over a youtube link",
  );

  // wrapWords honours "\n" as a forced break and otherwise wraps greedily.
  assert.deepEqual(wrapWords("WMT 017\nMAR 2024", 30), ["WMT 017", "MAR 2024"]);
  assert.deepEqual(wrapWords("WMT 017\nMAR 2024", 4), [
    "WMT",
    "017",
    "MAR",
    "2024",
  ]);
  assert.deepEqual(wrapWords("one two three", 7), ["one two", "three"]);

  // fitTitle never returns null and stays within 2 lines for every title the
  // derive rule can produce (the 33 real themes' worst cases, plus fallbacks).
  const titles = [
    "Something old (childhood)",
    "4 tracks from the 4 most memorable holidays",
    "Four amazing tracks featuring a killer solo…",
    "Three tracks with different lengths of time…",
    "4 tracks about real events or real people…",
    "Sex",
    "Family",
    "Complete Nonsense",
    "WMT 017\nMAR 2024",
    "WMT 033",
  ];
  for (const title of titles) {
    const fit = fitTitle(title, fakeMeasure, SPINE);
    assert.ok(fit, `fitTitle returns a result for ${JSON.stringify(title)}`);
    assert.ok(
      fit.lines.length >= 1 && fit.lines.length <= 2,
      `${title}: ${fit.lines.length} lines`,
    );
    assert.ok(
      fit.size >= SPINE.minSize && fit.size <= SPINE.maxSize,
      `${title}: size ${fit.size}`,
    );
  }
  assert.deepEqual(fitTitle("WMT 017\nMAR 2024", fakeMeasure, SPINE).lines, [
    "WMT 017",
    "MAR 2024",
  ]);

  // A single unbreakable 60-char word cannot fit at any size >= minSize: it
  // falls back to minSize, 2 lines, the last ending in an ellipsis.
  const word = "x".repeat(60);
  const squeezed = fitTitle(word, fakeMeasure, { ...SPINE, width: 100 });
  assert.equal(squeezed.size, SPINE.minSize);
  assert.equal(squeezed.lines.length, 2);
  assert.ok(
    squeezed.lines[1].endsWith("…"),
    "last line is truncated with an ellipsis",
  );
  assert.ok(
    fakeMeasure(squeezed.lines[1], SPINE.minSize) <= 100,
    "the truncated line fits the width",
  );

  console.log("sleeve-layout.test.ts: all assertions passed");
}

run();
