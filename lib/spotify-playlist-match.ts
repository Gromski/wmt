// spotify-playlist-match.ts — parse the public Spotify embed page and match a
// session's DB tracks to the playlist's tracks (quick 261209-ow5).
// Pure helper: no I/O, no @/lib/db. The script does the fetching and writing.

export type SpotifyTrack = {
  spotifyId: string;
  title: string;
  artist: string;
  durationMs: number | null;
  index: number;
};

export type SpotifyPlaylist = {
  name: string;
  tracks: SpotifyTrack[];
  skipped: number;
};

const SPOTIFY_ID_RE = /^[0-9A-Za-z]{22}$/;
const EMBED_PREFIX = "https://open.spotify.com/embed/playlist/";
const TRACK_URI_PREFIX = "spotify:track:";

/** Spotify IDs are exactly 22 base62 characters. */
export function isSpotifyId(id: string): boolean {
  return SPOTIFY_ID_RE.test(id);
}

/** Public embed page for a playlist; throws for anything that is not an ID. */
export function spotifyEmbedUrl(playlistId: string): string {
  if (!isSpotifyId(playlistId)) {
    throw new Error("invalid Spotify playlist id");
  }
  return `${EMBED_PREFIX}${playlistId}`;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Captures the body of the first <script> whose attributes carry the id. */
function extractNextData(html: string): string | null {
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(scriptRe)) {
    if (/\bid\s*=\s*["']?__NEXT_DATA__["']?(?=[\s>"']|$)/.test(m[1] ?? "")) {
      return m[2] ?? "";
    }
  }
  return null;
}

/**
 * Reads the track list out of a public embed page's __NEXT_DATA__ JSON.
 * Items that are not plain Spotify tracks are skipped and counted. Error
 * messages never include the page body.
 */
export function parseEmbedHtml(html: string): SpotifyPlaylist {
  const raw = extractNextData(html);
  if (raw === null) throw new Error("no __NEXT_DATA__ script");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error("__NEXT_DATA__ is not valid JSON");
  }

  const props = isRecord(json) ? json.props : undefined;
  const pageProps = isRecord(props) ? props.pageProps : undefined;
  const state = isRecord(pageProps) ? pageProps.state : undefined;
  const data = isRecord(state) ? state.data : undefined;
  const entity = isRecord(data) ? data.entity : undefined;
  if (!isRecord(entity) || !Array.isArray(entity.trackList)) {
    throw new Error("embed JSON has no entity.trackList");
  }

  const tracks: SpotifyTrack[] = [];
  let skipped = 0;
  for (const it of entity.trackList as unknown[]) {
    if (!isRecord(it)) {
      skipped++;
      continue;
    }
    const { uri, title, subtitle, duration, entityType } = it;
    if (
      (entityType !== undefined && entityType !== "track") ||
      typeof uri !== "string" ||
      !uri.startsWith(TRACK_URI_PREFIX) ||
      !isSpotifyId(uri.slice(TRACK_URI_PREFIX.length)) ||
      typeof title !== "string" ||
      typeof subtitle !== "string"
    ) {
      skipped++;
      continue;
    }
    tracks.push({
      spotifyId: uri.slice(TRACK_URI_PREFIX.length),
      title,
      artist: subtitle,
      durationMs:
        typeof duration === "number" && Number.isFinite(duration)
          ? duration
          : null,
      index: tracks.length,
    });
  }

  return {
    name: typeof entity.name === "string" ? entity.name : "",
    tracks,
    skipped,
  };
}
