// Spotify playlist backfill for tracks.spotify_id + sessions.spotify_playlist_id
// (quick 261209-ow5).
// Usage: npx tsx scripts/backfill-spotify.ts [--session N] [--write] [--force] [--probe]
//   --session N  only process session N (1..33)
//   --write      persist confident matches (default is a dry run)
//   --force      also overwrite spotify_id values that differ from the match
//   --probe      fetch + parse one playlist (default session 1), print its
//                tracks, touch no database
// Reads each session's public Spotify embed page (no auth, no Web API) and
// matches its tracks to the DB tracks one-to-one. Dry run by default; only
// confident matches are written; never deletes; idempotent, so rerun it after
// any Apple re-import (the import wipes sessions/tracks).
import { parseArgs } from "node:util";

import { config } from "dotenv";

import {
  parseEmbedHtml,
  type SessionTrack,
  type SpotifyPlaylist,
  spotifyEmbedUrl,
} from "@/lib/spotify-playlist-match";
import { SPOTIFY_PLAYLIST_IDS } from "@/lib/spotify-playlists";

const USAGE =
  "usage: npx tsx scripts/backfill-spotify.ts [--session N] [--write] [--force] [--probe]";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

async function fetchEmbedPlaylist(
  playlistId: string,
): Promise<SpotifyPlaylist> {
  const res = await fetch(spotifyEmbedUrl(playlistId), {
    headers: { "user-agent": USER_AGENT, accept: "text/html" },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseEmbedHtml(await res.text());
}

function fmtDuration(ms: number | null): string {
  if (ms === null) return "?:??";
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function usageExit(code: number, stream: "out" | "err" = "err"): never {
  (stream === "out" ? console.log : console.error)(USAGE);
  process.exit(code);
}

async function main() {
  let values: {
    session?: string;
    write?: boolean;
    force?: boolean;
    probe?: boolean;
    help?: boolean;
  };
  try {
    ({ values } = parseArgs({
      options: {
        session: { type: "string" },
        write: { type: "boolean" },
        force: { type: "boolean" },
        probe: { type: "boolean" },
        help: { type: "boolean" },
      },
      strict: true,
    }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return usageExit(1);
  }
  if (values.help) return usageExit(0, "out");

  let only: number | null = null;
  if (values.session !== undefined) {
    const n = /^\d+$/.test(values.session)
      ? Number(values.session)
      : Number.NaN;
    if (!Number.isInteger(n) || !(n in SPOTIFY_PLAYLIST_IDS)) {
      console.error(`invalid --session "${values.session}" (expected 1..33)`);
      return usageExit(1);
    }
    only = n;
  }

  if (values.probe) {
    // Before dotenv and any DB import: runs with no local.db and creates none.
    const n = only ?? 1;
    const id = SPOTIFY_PLAYLIST_IDS[n];
    if (!id) return usageExit(1);
    const playlist = await fetchEmbedPlaylist(id);
    console.log(
      `"${playlist.name}": ${playlist.tracks.length} tracks, ${playlist.skipped} skipped`,
    );
    for (const t of playlist.tracks) {
      console.log(
        `${t.index} ${t.spotifyId} ${t.title} / ${t.artist} ${fmtDuration(t.durationMs)}`,
      );
    }
    return;
  }

  await runReport({
    only,
    write: values.write === true,
    force: values.force === true,
  });
}

const POLITE_DELAY_MS = 1500;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function runReport(opts: {
  only: number | null;
  write: boolean;
  force: boolean;
}) {
  // lib/db reads DATABASE_URL at module load, so load env first, import after.
  config({ path: ".env.local", quiet: true });

  const { and, asc, eq, isNull } = await import("drizzle-orm");
  const schema = await import("@/db/schema");
  const { db } = await import("@/lib/db");
  const { matchSessionTracks, planSpotifyWrites } = await import(
    "@/lib/spotify-playlist-match"
  );

  if (opts.write) {
    try {
      await db
        .select({ id: schema.sessions.spotifyPlaylistId })
        .from(schema.sessions)
        .limit(1);
    } catch {
      console.error(
        'sessions.spotify_playlist_id is missing: run sqlite3 local.db "ALTER TABLE sessions ADD COLUMN spotify_playlist_id text" (or npm run db:push) first',
      );
      process.exit(1);
    }
  }

  // Never selects sessions.spotifyPlaylistId, so a dry run works before the DDL.
  const rows = await db
    .select({
      sessionNumber: schema.sessions.sessionNumber,
      trackId: schema.tracks.id,
      position: schema.sessionTracks.position,
      title: schema.tracks.title,
      artistName: schema.tracks.artistName,
      durationMs: schema.tracks.durationMs,
      spotifyId: schema.tracks.spotifyId,
    })
    .from(schema.sessions)
    .innerJoin(
      schema.sessionTracks,
      eq(schema.sessionTracks.sessionId, schema.sessions.id),
    )
    .innerJoin(
      schema.tracks,
      eq(schema.tracks.id, schema.sessionTracks.trackId),
    )
    .orderBy(
      asc(schema.sessions.sessionNumber),
      asc(schema.sessionTracks.position),
    );

  const bySession = new Map<number, SessionTrack[]>();
  for (const { sessionNumber, ...track } of rows) {
    const list = bySession.get(sessionNumber) ?? [];
    list.push(track);
    bySession.set(sessionNumber, list);
  }

  const targets =
    opts.only !== null
      ? [opts.only]
      : Object.keys(SPOTIFY_PLAYLIST_IDS)
          .map(Number)
          .sort((a, b) => a - b);

  const totals = {
    processed: 0,
    notInDb: 0,
    failed: 0,
    confident: 0,
    uncertain: 0,
    spotifyOnly: 0,
    appleOnly: 0,
    writes: 0,
    written: 0,
    alreadySet: 0,
    conflicts: 0,
  };

  let fetched = 0;
  for (const n of targets) {
    const dbTracks = bySession.get(n);
    const playlistId = SPOTIFY_PLAYLIST_IDS[n];
    if (!dbTracks || !playlistId) {
      console.log(`Session ${n}: not in local DB, skipped`);
      totals.notInDb++;
      continue;
    }

    if (fetched > 0) await sleep(POLITE_DELAY_MS);
    fetched++;
    let playlist: SpotifyPlaylist;
    try {
      playlist = await fetchEmbedPlaylist(playlistId);
    } catch (error) {
      console.log(
        `Session ${n}: fetch failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      totals.failed++;
      continue;
    }

    const match = matchSessionTracks(dbTracks, playlist.tracks);
    const plan = planSpotifyWrites(match.matched, { force: opts.force });

    console.log(
      `\nSession ${n}  "${playlist.name}"  db ${dbTracks.length} / spotify ${playlist.tracks.length}${playlist.skipped > 0 ? ` (${playlist.skipped} skipped)` : ""}`,
    );
    for (const m of match.matched) {
      const deltaSec =
        m.db.durationMs !== null && m.spotify.durationMs !== null
          ? (m.db.durationMs - m.spotify.durationMs) / 1000
          : null;
      const dur =
        deltaSec === null
          ? "dur ?"
          : `dur ${deltaSec >= 0 ? "+" : ""}${deltaSec.toFixed(1)}s`;
      console.log(
        `  ${m.status === "confident" ? "OK" : "??"} ${m.db.position} ${m.db.title} / ${m.db.artistName} -> ${m.spotify.title} / ${m.spotify.artist}  ${m.score.toFixed(2)} (t ${m.title.toFixed(2)} a ${m.artist.toFixed(2)}) ${dur}`,
      );
    }
    for (const t of match.spotifyOnly) {
      console.log(`  S+ ${t.title} / ${t.artist}`);
    }
    for (const t of match.appleOnly) {
      console.log(`  A- ${t.position} ${t.title} / ${t.artistName}`);
    }
    for (const c of plan.conflicts) {
      console.log(
        `  !! ${c.position} existing ${c.existing} vs proposed ${c.proposed}: ${opts.force ? "overwritten (--force)" : "kept, use --force"}`,
      );
    }

    let rowsAffected = 0;
    if (opts.write) {
      await db.transaction(async (tx) => {
        // The embed parsed, so the playlist is confirmed public: record it even
        // when no track IDs are written.
        await tx
          .update(schema.sessions)
          .set({ spotifyPlaylistId: playlistId })
          .where(eq(schema.sessions.sessionNumber, n));
        for (const w of plan.writes) {
          const where = opts.force
            ? eq(schema.tracks.id, w.trackId)
            : and(
                eq(schema.tracks.id, w.trackId),
                isNull(schema.tracks.spotifyId),
              );
          const res = await tx
            .update(schema.tracks)
            .set({ spotifyId: w.spotifyId })
            .where(where);
          rowsAffected += res.rowsAffected;
        }
      });
    }

    console.log(
      `  writes: ${plan.writes.length} new, ${plan.alreadySet} already set, ${plan.conflicts.length} conflicts, ${plan.uncertain} uncertain not written ${opts.write ? `(written: ${rowsAffected})` : "(dry run)"}`,
    );

    totals.processed++;
    totals.confident += match.matched.length - plan.uncertain;
    totals.uncertain += plan.uncertain;
    totals.spotifyOnly += match.spotifyOnly.length;
    totals.appleOnly += match.appleOnly.length;
    totals.writes += plan.writes.length;
    totals.written += rowsAffected;
    totals.alreadySet += plan.alreadySet;
    totals.conflicts += plan.conflicts.length;
  }

  console.log("\nTotals");
  console.log(
    `  sessions: ${totals.processed} processed, ${totals.notInDb} not in DB, ${totals.failed} fetch failed`,
  );
  console.log(
    `  matches: ${totals.confident} confident, ${totals.uncertain} uncertain, ${totals.spotifyOnly} spotify-only, ${totals.appleOnly} apple-only`,
  );
  console.log(
    opts.write
      ? `  track IDs written: ${totals.written}`
      : `  new track IDs would write: ${totals.writes}`,
  );
  console.log(`  already set: ${totals.alreadySet}`);
  console.log(`  conflicts: ${totals.conflicts}`);
  if (!opts.write) {
    console.log(
      "\nDry run: nothing written. Re-run with --write to persist confident matches.",
    );
  }
  if (totals.failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error(`error: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
