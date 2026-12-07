// artist-tags.test.ts — specification harness for lib/artist-tags.ts
// (quick 261206-vex). Run directly: `npx tsx lib/artist-tags.test.ts`.

import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import * as schema from "../db/schema";
import {
  buildAppleTagRows,
  insertAppleTagsIfMissing,
  writeArtistTags,
} from "./artist-tags";

async function run() {
  // ── buildAppleTagRows (pure) ──────────────────────────────────────────
  assert.deepEqual(
    buildAppleTagRows([
      {
        artistName: "Culture",
        genreNames: ["Reggae", "Music", "Roots Reggae"],
      },
    ]),
    [
      { artistName: "Culture", tag: "Reggae", rank: 1, source: "apple" },
      { artistName: "Culture", tag: "Roots Reggae", rank: 2, source: "apple" },
    ],
    "Music is dropped",
  );

  assert.deepEqual(
    buildAppleTagRows([
      { artistName: "X", genreNames: ["Electronic", "Music", "Dance"] },
      { artistName: "X", genreNames: ["Dance", "Music", "House"] },
    ]).map((r) => [r.tag, r.rank]),
    [
      ["Dance", 1],
      ["Electronic", 2],
      ["House", 3],
    ],
    "score by track count, tie-break by within-track position",
  );

  assert.deepEqual(
    buildAppleTagRows([
      {
        artistName: "Richie Havens",
        genreNames: ["Singer/Songwriter", "singer/songwriter", "Music"],
      },
    ]).map((r) => [r.tag, r.rank]),
    [["Singer/Songwriter", 1]],
    "duplicates within a track count once, first-seen casing kept",
  );

  assert.deepEqual(
    buildAppleTagRows([
      { artistName: "A", genreNames: ["Music"] },
      { artistName: "B", genreNames: null },
      { artistName: "C", genreNames: [] },
      { artistName: "D" },
    ]),
    [],
    "no usable genres, no rows",
  );

  const capped = buildAppleTagRows([
    { artistName: "A", genreNames: ["a", "b", "c", "d", "e", "f", "g"] },
  ]);
  assert.equal(capped.length, 5, "capped at 5 ranks");
  assert.equal(capped[4].rank, 5);

  // ── writeArtistTags against a temp-file database ───────────────────────
  const dir = mkdtempSync(join(tmpdir(), "artist-tags-test-"));
  try {
    const client = createClient({ url: `file:${join(dir, "t.db")}` });
    const db = drizzle(client, { schema });
    await client.execute(
      "create table artist_tags (id integer primary key autoincrement, artist_name text not null, tag text not null, rank integer not null, source text default 'lastfm' not null)",
    );
    const seed = [
      ["A", "rock", 1, "lastfm"],
      ["A", "indie", 2, "lastfm"],
      ["B", "soul", 1, "lastfm"],
      ["B", "funk", 2, "lastfm"],
      ["C", "Reggae", 1, "apple"],
    ] as const;
    for (const [a, t, r, s] of seed) {
      await client.execute({
        sql: "insert into artist_tags (artist_name, tag, rank, source) values (?, ?, ?, ?)",
        args: [a, t, r, s],
      });
    }
    const snapshot = async (source: string, artist?: string) =>
      (
        await client.execute({
          sql: `select artist_name, tag, rank from artist_tags where source = ?${artist ? " and artist_name = ?" : ""} order by artist_name, rank`,
          args: artist ? [source, artist] : [source],
        })
      ).rows.map((r) => [r.artist_name, r.tag, Number(r.rank)]);

    const lastfmBefore = await snapshot("lastfm");

    // Empty list for A, non-empty for B, plus one apple row for D.
    const res = await db.transaction((tx) =>
      writeArtistTags(tx, {
        lastfmTagsByArtist: new Map([
          ["A", []],
          ["B", ["jazz", "blues", "soul"]],
        ]),
        appleRows: [
          { artistName: "D", tag: "Dance", rank: 1, source: "apple" },
        ],
      }),
    );
    assert.deepEqual(res, { lastfmArtistsReplaced: 1, appleRowsWritten: 1 });
    assert.deepEqual(
      await snapshot("lastfm", "A"),
      lastfmBefore.filter((r) => r[0] === "A"),
      "empty list leaves A's lastfm rows untouched",
    );
    assert.deepEqual(
      await snapshot("lastfm", "B"),
      [
        ["B", "jazz", 1],
        ["B", "blues", 2],
        ["B", "soul", 3],
      ],
      "non-empty list replaces only B's lastfm rows",
    );
    assert.deepEqual(
      await snapshot("apple"),
      [["D", "Dance", 1]],
      "stale apple row for C removed, supplied apple rows inserted",
    );

    // Empty input preserves the whole lastfm set.
    const lastfmMid = await snapshot("lastfm");
    const res2 = await db.transaction((tx) =>
      writeArtistTags(tx, { lastfmTagsByArtist: new Map(), appleRows: [] }),
    );
    assert.deepEqual(res2, { lastfmArtistsReplaced: 0, appleRowsWritten: 0 });
    assert.deepEqual(await snapshot("lastfm"), lastfmMid, "lastfm set intact");
    assert.deepEqual(await snapshot("apple"), [], "apple rows refreshed");

    // ── insertAppleTagsIfMissing (single-track path, quick 261207-lcc) ────
    await client.execute("delete from artist_tags");
    for (const [a, t, r, src] of seed) {
      await client.execute({
        sql: "insert into artist_tags (artist_name, tag, rank, source) values (?, ?, ?, ?)",
        args: [a, t, r, src],
      });
    }
    const lastfmSeeded = await snapshot("lastfm");
    const inserted = await db.transaction((tx) =>
      insertAppleTagsIfMissing(
        tx,
        buildAppleTagRows([
          { artistName: "C", genreNames: ["Dub"] },
          { artistName: "D", genreNames: ["Dance", "Electronic", "Music"] },
        ]),
      ),
    );
    assert.equal(inserted, 2, "only D's two rows are inserted");
    assert.deepEqual(
      await snapshot("apple", "C"),
      [["C", "Reggae", 1]],
      "C already has apple rows and keeps exactly its single row",
    );
    assert.deepEqual(
      await snapshot("apple", "D"),
      [
        ["D", "Dance", 1],
        ["D", "Electronic", 2],
      ],
      "D gains apple rows",
    );
    assert.deepEqual(
      await snapshot("lastfm"),
      lastfmSeeded,
      "lastfm untouched",
    );
    const none = await db.transaction((tx) => insertAppleTagsIfMissing(tx, []));
    assert.equal(none, 0, "empty input inserts nothing");
    assert.deepEqual(
      (await snapshot("apple")).length,
      3,
      "nothing else changed",
    );
    client.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  console.log("artist-tags.test.ts: all assertions passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
