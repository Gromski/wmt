// One-off Apple artwork backfill for tracks.artwork_url (Phase 5, D-07).
// Usage: npx tsx scripts/backfill-artwork.ts [--probe]
// Admin-only: needs the local Apple developer key (APPLE_TEAM_ID,
// APPLE_KEY_ID, APPLE_PRIVATE_KEY in .env.local). It only fills artwork_url
// where it is NULL; it never deletes or overwrites rows. Idempotent.
// --probe prints one { id, artwork } sample and changes nothing.
import { config } from "dotenv";

async function main() {
  // lib/db reads DATABASE_URL at module load, so load env first, import after.
  config({ path: ".env.local", quiet: true });

  const { and, eq, isNotNull, isNull } = await import("drizzle-orm");
  const schema = await import("@/db/schema");
  const { db } = await import("@/lib/db");
  const { generateAppleDeveloperToken } = await import("@/lib/apple-dev-token");
  const { fetchCatalogSongsByIdDevToken } = await import(
    "@/lib/apple-music-client"
  );
  const { backfillArtwork } = await import("@/lib/artwork-backfill");

  const token = await generateAppleDeveloperToken();

  if (process.argv.includes("--probe")) {
    const [row] = await db
      .select({ appleId: schema.tracks.appleId })
      .from(schema.tracks)
      .where(isNotNull(schema.tracks.appleId))
      .limit(1);
    if (!row?.appleId) {
      console.error("error: no track with an apple_id to probe");
      process.exit(1);
    }
    const [song] = await fetchCatalogSongsByIdDevToken([row.appleId], token);
    console.log(
      JSON.stringify({
        id: row.appleId,
        artwork: song?.attributes?.artwork ?? null,
      }),
    );
    return;
  }

  const rows = await db
    .selectDistinct({ appleId: schema.tracks.appleId })
    .from(schema.tracks)
    .where(
      and(isNotNull(schema.tracks.appleId), isNull(schema.tracks.artworkUrl)),
    );
  const appleIds = rows.flatMap((r) => (r.appleId ? [r.appleId] : []));

  const result = await backfillArtwork({
    appleIds,
    fetchChunk: (ids) => fetchCatalogSongsByIdDevToken(ids, token),
    write: async (updates) => {
      let affected = 0;
      for (const { appleId, artworkUrl } of updates) {
        const res = await db
          .update(schema.tracks)
          .set({ artworkUrl })
          .where(
            and(
              eq(schema.tracks.appleId, appleId),
              isNull(schema.tracks.artworkUrl),
            ),
          );
        affected += res.rowsAffected;
      }
      return affected;
    },
    log: (line) => console.log(line),
  });

  console.log(
    `artwork backfill: requested ${result.requested}, updated ${result.updated}, not in catalog ${result.notInCatalog.length}, invalid ${result.invalidTemplate.length}, failed chunks ${result.failedChunks.length}`,
  );
  if (result.failedChunks.length > 0) process.exit(1);
}

main().catch((error) => {
  console.error(
    "error:",
    error instanceof Error ? error.message : "unknown error",
  );
  process.exit(1);
});
