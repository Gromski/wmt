// One-off seed of apple-source artist_tags rows from an Apple catalog probe
// JSON, for artists that have no Last.fm tags (quick 261206-vex).
// Usage: npx tsx scripts/backfill-apple-genres.ts PATH_TO_PROBE_JSON
// Never touches lastfm rows. No network calls, no credentials.
import { readFileSync } from "node:fs";

import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import * as schema from "@/db/schema";
import { buildAppleTagRows } from "@/lib/artist-tags";
import { db } from "@/lib/db";

const probeSchema = z.object({
  tracks: z.array(
    z.object({
      artist: z.string(),
      songGenres: z.array(z.string()).nullable(),
    }),
  ),
});

async function main() {
  const path = process.argv[2];
  if (!path) {
    console.error(
      "Usage: npx tsx scripts/backfill-apple-genres.ts PATH_TO_PROBE_JSON",
    );
    process.exit(1);
  }

  const probe = probeSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  const probeTracks = probe.tracks.map((t) => ({
    artistName: t.artist,
    genreNames: t.songGenres,
  }));
  const allRows = buildAppleTagRows(probeTracks);

  const lastfmArtists = new Set(
    (
      await db
        .selectDistinct({ artistName: schema.artistTags.artistName })
        .from(schema.artistTags)
        .where(eq(schema.artistTags.source, "lastfm"))
    ).map((r) => r.artistName),
  );

  const rows = allRows.filter((r) => !lastfmArtists.has(r.artistName));
  const seededArtists = [...new Set(rows.map((r) => r.artistName))];

  await db.transaction(async (tx) => {
    if (seededArtists.length > 0) {
      await tx
        .delete(schema.artistTags)
        .where(
          and(
            eq(schema.artistTags.source, "apple"),
            inArray(schema.artistTags.artistName, seededArtists),
          ),
        );
    }
    if (rows.length > 0) {
      await tx.insert(schema.artistTags).values(rows);
    }
  });

  const withRows = new Set(allRows.map((r) => r.artistName));
  const noRows = [
    ...new Set(
      probeTracks.map((t) => t.artistName).filter((a) => !withRows.has(a)),
    ),
  ];
  console.log(
    `backfill complete — ${seededArtists.length} artists, ${rows.length} apple rows seeded`,
  );
  if (noRows.length > 0) {
    console.log(`probe artists with no usable genres: ${noRows.join(", ")}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
