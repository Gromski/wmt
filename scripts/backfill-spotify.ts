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

import {
  parseEmbedHtml,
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

  console.error("error: report mode lands in Task 3");
  process.exit(1);
}

main().catch((error) => {
  console.error(`error: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
