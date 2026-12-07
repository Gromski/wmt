import { and, eq, isNull } from "drizzle-orm";
import { headers } from "next/headers";

import * as schema from "@/db/schema";
import { appleSongUrl, artistsMatch } from "@/lib/apple-catalog-match";
import { generateAppleDeveloperToken } from "@/lib/apple-dev-token";
import {
  catalogSongMetadata,
  overrideKeyPart,
  parseAppleMusicSongInput,
} from "@/lib/apple-link-overrides";
import { fetchCatalogSong } from "@/lib/apple-music-client";
import { buildAppleTagRows, insertAppleTagsIfMissing } from "@/lib/artist-tags";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Saves a manual Apple Music link for a track the import could not link
 * (quick 261207-lcc). The pasted URL is only parsed for its numeric song ID;
 * the server never fetches it. The ID is verified in the gb catalog (the
 * session page always links music.apple.com/gb) before anything is written.
 */
export async function POST(request: Request) {
  // Auth gate — same as /api/import: 401 before 403, before the body is read.
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "admin") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    trackId?: unknown;
    url?: unknown;
  };

  if (
    typeof body.trackId !== "number" ||
    !Number.isInteger(body.trackId) ||
    body.trackId <= 0 ||
    typeof body.url !== "string"
  ) {
    return Response.json(
      { error: "trackId (positive integer) and url (string) are required" },
      { status: 400 },
    );
  }
  const trackId = body.trackId;
  const sourceUrl = body.url.trim();

  const parsed = parseAppleMusicSongInput(sourceUrl);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  const appleId = parsed.appleId;

  const [track] = await db
    .select({
      id: schema.tracks.id,
      title: schema.tracks.title,
      artistName: schema.tracks.artistName,
      appleId: schema.tracks.appleId,
      releaseYear: schema.tracks.releaseYear,
      youtubeUrl: schema.tracks.youtubeUrl,
      sessionNumber: schema.sessions.sessionNumber,
    })
    .from(schema.tracks)
    .innerJoin(
      schema.sessionTracks,
      eq(schema.sessionTracks.trackId, schema.tracks.id),
    )
    .innerJoin(
      schema.sessions,
      eq(schema.sessions.id, schema.sessionTracks.sessionId),
    )
    .where(eq(schema.tracks.id, trackId))
    .limit(1);

  if (!track) {
    return Response.json({ error: "Track not found" }, { status: 404 });
  }
  if (track.youtubeUrl !== null) {
    return Response.json(
      { error: "YouTube-only picks are not on Apple Music" },
      { status: 400 },
    );
  }

  const titleKey = overrideKeyPart(track.title);
  const artistKey = overrideKeyPart(track.artistName);
  const [existing] = await db
    .select({ appleId: schema.appleLinkOverrides.appleId })
    .from(schema.appleLinkOverrides)
    .where(
      and(
        eq(schema.appleLinkOverrides.sessionNumber, track.sessionNumber),
        eq(schema.appleLinkOverrides.titleKey, titleKey),
        eq(schema.appleLinkOverrides.artistKey, artistKey),
      ),
    )
    .limit(1);

  if (track.appleId !== null && track.appleId !== existing?.appleId) {
    return Response.json(
      {
        error: "This track already has an Apple Music link from the catalogue.",
      },
      { status: 409 },
    );
  }

  let devToken: string;
  try {
    devToken = await generateAppleDeveloperToken();
  } catch (err) {
    console.error("[apple-link-override] developer token failed:", String(err));
    return Response.json(
      { error: "Apple developer token is not configured" },
      { status: 500 },
    );
  }

  let song: Awaited<ReturnType<typeof fetchCatalogSong>>;
  try {
    song = await fetchCatalogSong(appleId, devToken);
  } catch (err) {
    console.error("[apple-link-override] catalog lookup failed:", String(err));
    return Response.json(
      { error: "Apple Music lookup failed, try again" },
      { status: 502 },
    );
  }

  if (!song) {
    let message = `Apple Music song ${appleId} is not in the UK (gb) catalogue, so the link on the session page would not work.`;
    if (parsed.storefront !== null && parsed.storefront !== "gb") {
      message += ` The link you pasted is from the "${parsed.storefront}" store; find the song in the UK store and copy that link instead.`;
    }
    return Response.json({ error: message }, { status: 422 });
  }

  const metadata = catalogSongMetadata(song);

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.appleLinkOverrides)
      .values({
        sessionNumber: track.sessionNumber,
        titleKey,
        artistKey,
        title: track.title,
        artistName: track.artistName,
        appleId,
        isrc: metadata.isrc,
        releaseYear: metadata.releaseYear,
        genreNames: JSON.stringify(metadata.genreNames),
        sourceUrl,
      })
      .onConflictDoUpdate({
        target: [
          schema.appleLinkOverrides.sessionNumber,
          schema.appleLinkOverrides.titleKey,
          schema.appleLinkOverrides.artistKey,
        ],
        set: {
          title: track.title,
          artistName: track.artistName,
          appleId,
          isrc: metadata.isrc,
          releaseYear: metadata.releaseYear,
          genreNames: JSON.stringify(metadata.genreNames),
          sourceUrl,
        },
      });

    await tx
      .update(schema.tracks)
      .set({
        appleId,
        isrc: metadata.isrc,
        ...(track.releaseYear === null
          ? { releaseYear: metadata.releaseYear }
          : {}),
      })
      .where(eq(schema.tracks.id, track.id));

    // Apple genre tags for this artist, only when it has none yet. Never the
    // full-import writer: it would wipe every other artist's apple rows.
    await insertAppleTagsIfMissing(
      tx,
      buildAppleTagRows([
        { artistName: track.artistName, genreNames: metadata.genreNames },
      ]),
    );
  });

  console.log(
    `[apple-link-override] saved S${track.sessionNumber} "${track.title}" - ${track.artistName} -> ${appleSongUrl(appleId)}`,
  );

  const matchedTitle = song.attributes?.name ?? null;
  const matchedArtist = song.attributes?.artistName ?? null;
  const warning =
    matchedArtist !== null && !artistsMatch(track.artistName, matchedArtist)
      ? `Apple lists this song as "${matchedTitle ?? ""}" by ${matchedArtist}; check it is the right one.`
      : null;

  return Response.json({
    override: {
      sessionNumber: track.sessionNumber,
      title: track.title,
      artistName: track.artistName,
      appleId,
      url: appleSongUrl(appleId),
    },
    matched: {
      title: matchedTitle,
      artistName: matchedArtist,
      albumName: song.attributes?.albumName ?? null,
    },
    warning,
  });
}

/**
 * Removes a manual override and clears the apple_id/isrc it set on the current
 * track. Only a track still carrying the override's own appleId is cleared, so
 * a catalogue-sourced ID is never wiped. releaseYear and artist_tags are left
 * alone; the next import recomputes both.
 */
export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "admin") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const idParam = new URL(request.url).searchParams.get("id");
  const id = idParam !== null && /^\d+$/.test(idParam) ? Number(idParam) : 0;
  if (!Number.isSafeInteger(id) || id <= 0) {
    return Response.json({ error: "Invalid override id" }, { status: 400 });
  }

  const [override] = await db
    .select()
    .from(schema.appleLinkOverrides)
    .where(eq(schema.appleLinkOverrides.id, id))
    .limit(1);

  if (!override) {
    return Response.json({ error: "Override not found" }, { status: 404 });
  }

  let cleared = 0;
  await db.transaction(async (tx) => {
    await tx
      .delete(schema.appleLinkOverrides)
      .where(eq(schema.appleLinkOverrides.id, id));

    const candidates = await tx
      .select({
        id: schema.tracks.id,
        title: schema.tracks.title,
        artistName: schema.tracks.artistName,
      })
      .from(schema.tracks)
      .innerJoin(
        schema.sessionTracks,
        eq(schema.sessionTracks.trackId, schema.tracks.id),
      )
      .innerJoin(
        schema.sessions,
        eq(schema.sessions.id, schema.sessionTracks.sessionId),
      )
      .where(
        and(
          eq(schema.sessions.sessionNumber, override.sessionNumber),
          isNull(schema.tracks.youtubeUrl),
          eq(schema.tracks.appleId, override.appleId),
        ),
      );

    for (const t of candidates) {
      if (
        overrideKeyPart(t.title) !== override.titleKey ||
        overrideKeyPart(t.artistName) !== override.artistKey
      ) {
        continue;
      }
      await tx
        .update(schema.tracks)
        .set({ appleId: null, isrc: null })
        .where(eq(schema.tracks.id, t.id));
      cleared++;
    }
  });

  console.log(
    `[apple-link-override] removed S${override.sessionNumber} "${override.title}" - ${override.artistName} (${override.appleId}), cleared ${cleared} track(s)`,
  );

  return Response.json({ ok: true, clearedTracks: cleared });
}
