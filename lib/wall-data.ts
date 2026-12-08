import { asc, eq } from "drizzle-orm";

import * as schema from "@/db/schema";
import { buildArtistGenreMap } from "@/lib/analytics";
import { db } from "@/lib/db";

// Phase 5 SC-6 — read-only display query for the staff-picks wall. One
// attributed pick per row, carrying the fields the staff-card facts need
// that AttributedRow does not (session date, position, duration, artwork).
// Genre resolves through buildArtistGenreMap, the same path getAnalyticsData
// uses, so the wall and the stats agree. This does NOT replace or alter
// getAnalyticsData (D-16).

export type WallRow = {
  sessionNumber: number;
  sessionDateMs: number | null;
  position: number;
  title: string;
  artistName: string;
  initials: string;
  name: string;
  releaseYear: number | null;
  durationMs: number | null;
  artworkUrl: string | null; // validated Apple template; render via artworkUrl()
  genre: string | null;
};

export async function getWallRows(): Promise<WallRow[]> {
  const rows = await db
    .select({
      sessionNumber: schema.sessions.sessionNumber,
      sessionDate: schema.sessions.date,
      position: schema.sessionTracks.position,
      title: schema.tracks.title,
      artistName: schema.tracks.artistName,
      initials: schema.contributors.initials,
      name: schema.contributors.name,
      releaseYear: schema.tracks.releaseYear,
      durationMs: schema.tracks.durationMs,
      artworkUrl: schema.tracks.artworkUrl,
    })
    .from(schema.sessionTracks)
    .innerJoin(
      schema.contributors,
      eq(schema.sessionTracks.attributedContributorId, schema.contributors.id),
    )
    .innerJoin(
      schema.tracks,
      eq(schema.tracks.id, schema.sessionTracks.trackId),
    )
    .innerJoin(
      schema.sessions,
      eq(schema.sessions.id, schema.sessionTracks.sessionId),
    )
    .orderBy(
      asc(schema.sessions.sessionNumber),
      asc(schema.sessionTracks.position),
    );

  const tagRows = await db
    .select({
      artistName: schema.artistTags.artistName,
      tag: schema.artistTags.tag,
      rank: schema.artistTags.rank,
      source: schema.artistTags.source,
    })
    .from(schema.artistTags)
    .orderBy(asc(schema.artistTags.artistName), asc(schema.artistTags.rank));
  const genreByArtist = buildArtistGenreMap(tagRows);

  return rows.map((row) => ({
    sessionNumber: row.sessionNumber,
    sessionDateMs: row.sessionDate ? row.sessionDate.getTime() : null,
    position: row.position,
    title: row.title,
    artistName: row.artistName,
    initials: row.initials,
    name: row.name,
    releaseYear: row.releaseYear ?? null,
    durationMs: row.durationMs ?? null,
    artworkUrl: row.artworkUrl ?? null,
    genre: genreByArtist.get(row.artistName) ?? null,
  }));
}
