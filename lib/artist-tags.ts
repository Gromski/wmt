// artist-tags.ts — artist_tags write helpers (quick 261206-vex).
// Pure/server-side helper — deliberately does NOT import @/lib/db so tests can
// run it against a temp database.

import type { ResultSet } from "@libsql/client";
import { and, eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type * as schemaTypes from "@/db/schema";
import * as schema from "@/db/schema";
import { APPLE_IGNORED_GENRES, normalizeTag } from "@/lib/genre-whitelist";

export type AppleTagRow = {
  artistName: string;
  tag: string;
  rank: number;
  source: "apple";
};

const MAX_APPLE_TAGS = 5;

/**
 * Derives apple-source artist_tags rows from Apple catalog genreNames.
 *
 * Per artist: genres are scored by the number of tracks that carry them
 * (descending), ties broken by lowest within-track position, then first seen.
 * Duplicates within one track count once, matching is case-insensitive and the
 * first-seen casing is kept. Apple's generic "Music" and blank names are
 * dropped. At most 5 ranks per artist; artists with no usable genre yield no
 * rows. Artists appear in first-seen order.
 */
export function buildAppleTagRows(
  tracks: ReadonlyArray<{
    artistName: string;
    genreNames?: readonly string[] | null;
  }>,
): AppleTagRow[] {
  type Score = {
    tag: string;
    count: number;
    minIndex: number;
    seen: number;
  };
  const byArtist = new Map<string, Map<string, Score>>();

  for (const track of tracks) {
    let scores = byArtist.get(track.artistName);
    if (!scores) {
      scores = new Map();
      byArtist.set(track.artistName, scores);
    }
    const inThisTrack = new Set<string>();
    (track.genreNames ?? []).forEach((name, index) => {
      const key = normalizeTag(name);
      if (key === "" || APPLE_IGNORED_GENRES.has(key)) return;
      if (inThisTrack.has(key)) return;
      inThisTrack.add(key);
      const existing = scores.get(key);
      if (existing) {
        existing.count += 1;
        existing.minIndex = Math.min(existing.minIndex, index);
      } else {
        scores.set(key, {
          tag: name.trim(),
          count: 1,
          minIndex: index,
          seen: scores.size,
        });
      }
    });
  }

  const rows: AppleTagRow[] = [];
  for (const [artistName, scores] of byArtist) {
    const ranked = [...scores.values()]
      .sort(
        (a, b) =>
          b.count - a.count || a.minIndex - b.minIndex || a.seen - b.seen,
      )
      .slice(0, MAX_APPLE_TAGS);
    ranked.forEach((s, i) => {
      rows.push({ artistName, tag: s.tag, rank: i + 1, source: "apple" });
    });
  }
  return rows;
}

type TagsDb = BaseSQLiteDatabase<"async", ResultSet, typeof schemaTypes>;

/**
 * Preserving writer for artist_tags. Last.fm rows are NEVER deleted wholesale:
 * only an artist with a non-empty fresh tag list has its lastfm rows replaced,
 * so an empty or failed Last.fm result keeps what is already stored. Apple
 * rows are a refreshable fallback and are replaced entirely each call.
 */
export async function writeArtistTags(
  db: TagsDb,
  input: {
    lastfmTagsByArtist: ReadonlyMap<string, readonly string[]>;
    appleRows: readonly AppleTagRow[];
  },
): Promise<{ lastfmArtistsReplaced: number; appleRowsWritten: number }> {
  let lastfmArtistsReplaced = 0;

  for (const [artistName, tags] of input.lastfmTagsByArtist) {
    if (tags.length === 0) continue;
    await db
      .delete(schema.artistTags)
      .where(
        and(
          eq(schema.artistTags.source, "lastfm"),
          eq(schema.artistTags.artistName, artistName),
        ),
      );
    await db.insert(schema.artistTags).values(
      tags.map((tag, i) => ({
        artistName,
        tag,
        rank: i + 1,
        source: "lastfm" as const,
      })),
    );
    lastfmArtistsReplaced++;
  }

  await db
    .delete(schema.artistTags)
    .where(eq(schema.artistTags.source, "apple"));
  if (input.appleRows.length > 0) {
    await db.insert(schema.artistTags).values([...input.appleRows]);
  }

  return {
    lastfmArtistsReplaced,
    appleRowsWritten: input.appleRows.length,
  };
}

/**
 * Insert-only apple-source tag writer for ONE saved manual Apple link (quick
 * 261207-lcc). The full-import writer above replaces every apple row and
 * cannot take a partial set, so this inserts an artist's rows only when that
 * artist has no apple rows yet. It never deletes anything. Returns the number
 * of rows inserted.
 */
export async function insertAppleTagsIfMissing(
  db: TagsDb,
  rows: readonly AppleTagRow[],
): Promise<number> {
  const byArtist = new Map<string, AppleTagRow[]>();
  for (const row of rows) {
    const list = byArtist.get(row.artistName);
    if (list) list.push(row);
    else byArtist.set(row.artistName, [row]);
  }

  let inserted = 0;
  for (const [artistName, artistRows] of byArtist) {
    const existing = await db
      .select({ id: schema.artistTags.id })
      .from(schema.artistTags)
      .where(
        and(
          eq(schema.artistTags.source, "apple"),
          eq(schema.artistTags.artistName, artistName),
        ),
      )
      .limit(1);
    if (existing.length > 0) continue;
    await db.insert(schema.artistTags).values(artistRows);
    inserted += artistRows.length;
  }
  return inserted;
}
