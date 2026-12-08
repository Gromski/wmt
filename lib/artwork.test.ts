// artwork.test.ts — specification harness for lib/artwork.ts. Pure, no DB —
// runnable directly via `npx tsx lib/artwork.test.ts`.

import assert from "node:assert/strict";

import {
  ARTWORK_SIZES,
  artworkByAppleId,
  artworkUrl,
  extractArtworkTemplate,
  isAppleArtworkTemplate,
} from "./artwork";

const GOOD = "https://is1-ssl.mzstatic.com/image/thumb/Music/x/{w}x{h}bb.jpg";

function run() {
  // isAppleArtworkTemplate: accepts only https *.mzstatic.com with {w} and {h}.
  assert.equal(isAppleArtworkTemplate(GOOD), true);
  assert.equal(
    isAppleArtworkTemplate("http://is1-ssl.mzstatic.com/x/{w}x{h}bb.jpg"),
    false,
    "http is rejected",
  );
  assert.equal(
    isAppleArtworkTemplate("https://evil.example/{w}x{h}.jpg"),
    false,
    "non-mzstatic host is rejected",
  );
  assert.equal(
    isAppleArtworkTemplate("https://is1-ssl.mzstatic.com.evil.example/{w}x{h}"),
    false,
    "look-alike host suffix is rejected",
  );
  assert.equal(
    isAppleArtworkTemplate("https://is1-ssl.mzstatic.com/x/{w}x300bb.jpg"),
    false,
    "missing {h} is rejected",
  );
  assert.equal(isAppleArtworkTemplate("javascript:alert(1)"), false);
  assert.equal(isAppleArtworkTemplate(""), false);

  // extractArtworkTemplate
  assert.equal(extractArtworkTemplate({ url: GOOD }), GOOD);
  assert.equal(
    extractArtworkTemplate({ url: "https://evil.example/{w}x{h}" }),
    null,
  );
  assert.equal(extractArtworkTemplate({}), null);
  assert.equal(extractArtworkTemplate(undefined), null);

  // artworkUrl: sizes substituted, no placeholders left.
  const sized = artworkUrl(GOOD, 160);
  assert.ok(sized.includes("160x160"));
  assert.ok(!sized.includes("{"));
  const withCrop = artworkUrl(
    "https://is1-ssl.mzstatic.com/x/{w}x{h}{c}.{f}",
    80,
  );
  assert.equal(withCrop, "https://is1-ssl.mzstatic.com/x/80x80bb.jpg");
  assert.deepEqual(ARTWORK_SIZES, { mosaic: 160, row: 80, hero: 600 });

  // artworkByAppleId: id -> template, skipping missing or invalid artwork.
  const map = artworkByAppleId([
    { id: "1", attributes: { artwork: { url: GOOD } } },
    { id: "2", attributes: {} },
    { id: "3" },
    {
      id: "4",
      attributes: { artwork: { url: "https://evil.example/{w}x{h}" } },
    },
  ]);
  assert.equal(map.size, 1);
  assert.equal(map.get("1"), GOOD);

  console.log("artwork.test.ts: all assertions passed");
}

run();
