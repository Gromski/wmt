import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { DeckClient, type DeckTrack } from "@/components/deck/DeckClient";
import * as schema from "@/db/schema";
import { type ArtistTagRow, buildArtistGenreMap } from "@/lib/analytics";
import { isAppleArtworkTemplate } from "@/lib/artwork";
import { db } from "@/lib/db";
import { byPlatform } from "@/lib/listen-platform";
import { listenLink, playlistLink, roundPrompts } from "@/lib/release";
import { buildRepeatIndex, repeatKey } from "@/lib/repeats";
import { buildSleeveSession } from "@/lib/sleeve-layout";
import { MONTHS } from "@/lib/sleeve-title";
import { yearTextColor } from "@/lib/year-colors";

// Static publish: prerender every session page at build from the baked data
// snapshot so production needs no runtime database. dynamicParams=false means
// any non-prerendered session number 404s statically instead of invoking a
// server function. Do NOT add a loading.tsx beside this page: it would break
// the later shared-element crate-to-deck transition (RESEARCH Pitfall 2).
export const dynamicParams = false;

export async function generateStaticParams() {
  const rows = await db
    .select({ sessionNumber: schema.sessions.sessionNumber })
    .from(schema.sessions);
  return rows.map((row) => ({ sessionNumber: String(row.sessionNumber) }));
}

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ sessionNumber: string }>;
}) {
  const { sessionNumber } = await params;
  const num = Number.parseInt(sessionNumber, 10);
  if (Number.isNaN(num)) notFound();

  const rows = await db
    .select({
      sessionNumber: schema.sessions.sessionNumber,
      theme: schema.sessions.theme,
      date: schema.sessions.date,
      description: schema.sessions.description,
      spotifyPlaylistId: schema.sessions.spotifyPlaylistId,
      attributionParsed: schema.sessions.attributionParsed,
      position: schema.sessionTracks.position,
      title: schema.tracks.title,
      artistName: schema.tracks.artistName,
      albumName: schema.tracks.albumName,
      releaseYear: schema.tracks.releaseYear,
      appleId: schema.tracks.appleId,
      spotifyId: schema.tracks.spotifyId,
      youtubeUrl: schema.tracks.youtubeUrl,
      artworkUrl: schema.tracks.artworkUrl,
      durationMs: schema.tracks.durationMs,
      contributorInitials: schema.contributors.initials,
      contributorName: schema.contributors.name,
    })
    .from(schema.sessions)
    .leftJoin(
      schema.sessionTracks,
      eq(schema.sessionTracks.sessionId, schema.sessions.id),
    )
    .leftJoin(schema.tracks, eq(schema.tracks.id, schema.sessionTracks.trackId))
    .leftJoin(
      schema.contributors,
      eq(schema.contributors.id, schema.sessionTracks.attributedContributorId),
    )
    .where(eq(schema.sessions.sessionNumber, num))
    .orderBy(schema.sessionTracks.position);

  if (rows.length === 0) notFound();

  // Archive-wide query (~474 rows, build-time only): a repeat can only be
  // detected by comparing across sessions. Carries the picker's initials so
  // the deck can say "also picked in WMT 012 (JS)".
  const allTrackRows = await db
    .select({
      sessionNumber: schema.sessions.sessionNumber,
      title: schema.tracks.title,
      artistName: schema.tracks.artistName,
      initials: schema.contributors.initials,
    })
    .from(schema.sessionTracks)
    .innerJoin(
      schema.tracks,
      eq(schema.tracks.id, schema.sessionTracks.trackId),
    )
    .innerJoin(
      schema.sessions,
      eq(schema.sessions.id, schema.sessionTracks.sessionId),
    )
    .leftJoin(
      schema.contributors,
      eq(schema.contributors.id, schema.sessionTracks.attributedContributorId),
    );
  const repeatIndex = buildRepeatIndex(allTrackRows);
  const pickersByKey = new Map<
    string,
    { sessionNumber: number; initials: string | null }[]
  >();
  for (const r of allTrackRows) {
    if (r.sessionNumber === num) continue;
    const key = repeatKey(r.title, r.artistName);
    if (!repeatIndex.has(key)) continue;
    const list = pickersByKey.get(key) ?? [];
    if (
      !list.some(
        (p) => p.sessionNumber === r.sessionNumber && p.initials === r.initials,
      )
    ) {
      list.push({ sessionNumber: r.sessionNumber, initials: r.initials });
    }
    pickersByKey.set(key, list);
  }
  for (const list of pickersByKey.values()) {
    list.sort((a, b) => a.sessionNumber - b.sessionNumber);
  }

  // Primary genre per artist (Last.fm first, Apple fallback), as analytics does.
  const tagRows: ArtistTagRow[] = await db
    .select({
      artistName: schema.artistTags.artistName,
      tag: schema.artistTags.tag,
      rank: schema.artistTags.rank,
      source: schema.artistTags.source,
    })
    .from(schema.artistTags);
  const genreByArtist = buildArtistGenreMap(tagRows);

  const first = rows[0];
  const dateMs =
    first.date instanceof Date ? first.date.getTime() : (first.date ?? null);

  const tracks: DeckTrack[] = rows
    .filter((r) => r.position !== null)
    .map((r) => ({
      position: r.position as number,
      title: r.title ?? "",
      artistName: r.artistName ?? "",
      albumName: r.albumName,
      releaseYear: r.releaseYear,
      durationMs: r.durationMs,
      genre: genreByArtist.get(r.artistName ?? "") ?? null,
      // Read-time allow-list (T-05-34): anything that is not an https
      // *.mzstatic.com template becomes null and the deck shows its fallback tile.
      artworkUrl:
        r.artworkUrl && isAppleArtworkTemplate(r.artworkUrl)
          ? r.artworkUrl
          : null,
      appleId: r.appleId,
      youtubeUrl: r.youtubeUrl,
      initials: r.contributorInitials,
      pickerName: r.contributorName,
      // Validated here, once: only numeric Apple ids, 22-char Spotify ids and
      // https YouTube hosts. Both preferences are resolved server-side (the
      // page is a static prerender); the client only picks between them.
      listen: byPlatform((p) =>
        listenLink(
          {
            appleId: r.appleId,
            spotifyId: r.spotifyId,
            youtubeUrl: r.youtubeUrl,
          },
          p,
        ),
      ),
      repeats:
        pickersByKey.get(repeatKey(r.title ?? "", r.artistName ?? "")) ?? [],
    }));

  // A session with no session_tracks rows yields one left-join row with a null
  // position, passes the rows.length guard above and would crash DeckClient in
  // prerender (tracks[0] undefined, (index + 1) / n is NaN). dynamicParams=false
  // then renders the shop's "No such record" page for it instead (T-05-35).
  if (tracks.length === 0) notFound();

  // D-05: the sleeve title is derived from the theme, never stored. The sleeve
  // model also gives the catalogue number, year colours and round size.
  const sleeve = buildSleeveSession({
    sessionNumber: first.sessionNumber,
    theme: first.theme,
    dateMs,
    tracks: tracks.map((t) => ({
      position: t.position,
      title: t.title,
      artistName: t.artistName,
      initials: t.initials,
      artworkUrl: t.artworkUrl,
      youtubeUrl: t.youtubeUrl,
    })),
  });

  // One prompt per round, only when the theme splits cleanly into that many.
  const roundCount = Math.ceil(
    Math.min(tracks.length, 4 * sleeve.roundSize) / sleeve.roundSize,
  );
  const prompts = roundPrompts(first.theme, roundCount);

  const dateLong =
    dateMs === null
      ? null
      : new Date(dateMs).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        });
  const dateShort =
    dateMs === null
      ? null
      : `${MONTHS[new Date(dateMs).getUTCMonth()]} ${new Date(dateMs).getUTCFullYear()}`;

  return (
    <main>
      <DeckClient
        session={{
          sessionNumber: first.sessionNumber,
          catalogue: sleeve.catalogue,
          title: sleeve.title,
          theme: first.theme,
          description: first.description,
          dateMs,
          dateLong,
          dateShort,
          colors: sleeve.colors,
          yearText: yearTextColor(sleeve.year),
          roundSize: sleeve.roundSize,
          prompts,
          playlist: playlistLink({
            spotifyPlaylistId: first.spotifyPlaylistId,
          }),
          attributionPending: !first.attributionParsed,
          tracks,
        }}
      />
    </main>
  );
}
