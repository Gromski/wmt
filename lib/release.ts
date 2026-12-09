// release.ts — pure release logic for the session deck: rounds and sides,
// per-round prompts, the tonearm walk, position lines, validated Listen links
// and liner-note lines. No DOM, no I/O; relative imports only so the test runs
// bare under tsx. Ported from sketch 004 (roundPrompts, arm formula, queue).

import { DEFAULT_PLATFORM, type Platform } from "./listen-platform";
import { positionLabel } from "./sleeve-layout";

/** Rounds a session is split into: A-D sides, then an optional BONUS group. */
const ROUND_COUNT = 4;

export type RoundGroup<T> = {
  key: string;
  label: string;
  /** 1-based round number, or null for the trailing BONUS group. */
  round: number | null;
  tracks: T[];
};

/**
 * Groups picks into rounds of `roundSize` (one pick per present picker, so
 * three-person sessions get rounds of 3). Picks beyond four rounds go to a
 * trailing BONUS group (E1, E2...). Input order does not matter; output is by
 * position.
 */
export function groupRounds<T extends { position: number }>(
  tracks: T[],
  roundSize: number,
): RoundGroup<T>[] {
  const size = Math.max(1, roundSize);
  const sorted = [...tracks].sort((a, b) => a.position - b.position);

  // Membership follows the pick's position (the same rule as positionLabel),
  // so a round always matches its A-D side label.
  const byRound = new Map<number, T[]>();
  const bonus: T[] = [];
  for (const t of sorted) {
    const idx = t.position - 1;
    if (idx >= ROUND_COUNT * size) {
      bonus.push(t);
      continue;
    }
    const r = Math.floor(idx / size);
    byRound.set(r, [...(byRound.get(r) ?? []), t]);
  }

  const groups: RoundGroup<T>[] = [...byRound.entries()]
    .sort(([a], [b]) => a - b)
    .map(([r, group]) => ({
      key: `round-${r + 1}`,
      label: `ROUND ${r + 1}`,
      round: r + 1,
      tracks: group,
    }));
  if (bonus.length > 0) {
    groups.push({ key: "bonus", label: "BONUS", round: null, tracks: bonus });
  }
  return groups;
}

const MAX_PROMPT = 140;

/**
 * Splits a theme into one prompt per round ("1. Mammal 2. Bird..." or
 * "Soul from the 60s, disco from the 70s..."). Returns null unless the part
 * count equals the round count and every part is <= 140 chars.
 */
export function roundPrompts(theme: string, rounds: number): string[] | null {
  if (rounds < 1) return null;
  const text = theme.trim();
  let parts: string[];
  if (/(?:^|\s)1[.)]\s/.test(text)) {
    parts = text.split(/(?:^|\s)\d[.)]\s+/).slice(1);
  } else {
    parts = [];
    let depth = 0;
    let cur = "";
    for (const tk of text.split(/(\(|\)|;|,|\s+and\s+)/)) {
      if (tk === "(") depth++;
      if (tk === ")") depth--;
      if (depth === 0 && (tk === ";" || tk === "," || /^\s+and\s+$/.test(tk))) {
        parts.push(cur);
        cur = "";
      } else {
        cur += tk;
      }
    }
    parts.push(cur);
  }
  parts = parts.map((p) => p.trim().replace(/[.;,]$/, "")).filter(Boolean);
  return parts.length === rounds && parts.every((p) => p.length <= MAX_PROMPT)
    ? parts
    : null;
}

/**
 * Tonearm angle for pick `i` of `n`: lands on the lead-in groove at 31deg and
 * walks linearly to the run-out at 51deg. Guarded for a single pick (no NaN).
 */
export function armDegrees(i: number, n: number): number {
  return 31 + (i / Math.max(1, n - 1)) * 20;
}

/**
 * Mono position line under the deck: `A1 · ROUND 1 · TRACK 1 OF 16`, or
 * `E1 · BONUS · TRACK 17 OF 17` for a pick beyond the fourth round.
 */
export function positionLine(
  i: number,
  n: number,
  position: number,
  roundSize: number,
): string {
  const size = Math.max(1, roundSize);
  const idx = position - 1;
  const where =
    idx < ROUND_COUNT * size ? `ROUND ${Math.floor(idx / size) + 1}` : "BONUS";
  return `${positionLabel(position, size)} · ${where} · TRACK ${i + 1} OF ${n}`;
}

export type ListenLink = {
  kind: "apple" | "spotify" | "youtube";
  label: "Listen on Apple Music" | "Listen on Spotify" | "Listen on YouTube";
  href: string;
};

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "music.youtube.com",
]);

// A Spotify id is exactly 22 base62 chars. This mirrors isSpotifyId in
// lib/spotify-playlist-match.ts, which is NOT imported: it pulls in the admin
// matcher chain (including an @/ alias import) and this module must stay
// relative-imports-only for bare tsx tests and the client bundle.
const SPOTIFY_ID = /^[0-9A-Za-z]{22}$/;

/**
 * The only outbound playback path. Apple links are built from numeric ids on
 * music.apple.com/gb; Spotify links from 22-char base62 ids on
 * open.spotify.com; YouTube links must be https on an allow-listed host.
 * The preferred platform is tried first, then the other, then YouTube.
 * Anything else yields null (T-05-16, T-261209-r26-01).
 */
export function listenLink(
  t: {
    appleId: string | null;
    spotifyId?: string | null;
    youtubeUrl: string | null;
  },
  prefer: Platform = DEFAULT_PLATFORM,
): ListenLink | null {
  const apple: ListenLink | null =
    t.appleId && /^\d+$/.test(t.appleId)
      ? {
          kind: "apple",
          label: "Listen on Apple Music",
          href: `https://music.apple.com/gb/song/${t.appleId}`,
        }
      : null;
  const spotify: ListenLink | null =
    t.spotifyId && SPOTIFY_ID.test(t.spotifyId)
      ? {
          kind: "spotify",
          label: "Listen on Spotify",
          href: `https://open.spotify.com/track/${t.spotifyId}`,
        }
      : null;
  const platform =
    prefer === "spotify" ? (spotify ?? apple) : (apple ?? spotify);
  if (platform) return platform;
  if (t.youtubeUrl) {
    try {
      const u = new URL(t.youtubeUrl);
      if (
        u.protocol === "https:" &&
        u.username === "" &&
        u.password === "" &&
        YOUTUBE_HOSTS.has(u.hostname)
      ) {
        return { kind: "youtube", label: "Listen on YouTube", href: u.href };
      }
    } catch {
      // not a URL: no link
    }
  }
  return null;
}

export type PlaylistLink = {
  kind: "spotify";
  label: "Open playlist on Spotify";
  href: string;
};

/**
 * The session-level "open playlist" link. Only Spotify is linkable:
 * sessions.apple_music_playlist_id holds Apple LIBRARY playlist ids (p.…, from
 * /me/library/playlists) that resolve only for the owner's signed-in account,
 * so no public Apple playlist URL can be built. The Apple link is left out
 * rather than shipped broken, and under the preference rule ("preferred, else
 * the other platform") both preferences land on Spotify. Ids must be 22-char
 * base62 (T-261209-r26-01).
 */
export function playlistLink(s: {
  spotifyPlaylistId: string | null;
}): PlaylistLink | null {
  if (!s.spotifyPlaylistId || !SPOTIFY_ID.test(s.spotifyPlaylistId)) {
    return null;
  }
  return {
    kind: "spotify",
    label: "Open playlist on Spotify",
    href: `https://open.spotify.com/playlist/${s.spotifyPlaylistId}`,
  };
}

export type LinerLine = {
  initials: string;
  /** First name (falls back to the initials). */
  name: string;
  picks: number;
  /** Total length of the picker's picks, rounded to whole minutes. */
  minutes: number;
  /** The first three distinct artists, in running order. */
  artists: string[];
};

/** One liner-note line per picker, in pick order. */
export function linerNoteLines(
  tracks: {
    initials: string | null;
    pickerName: string | null;
    artistName: string;
    durationMs: number | null;
  }[],
  pickOrder: string[],
): LinerLine[] {
  return pickOrder.map((initials) => {
    const mine = tracks.filter((t) => t.initials === initials);
    const totalMs = mine.reduce((sum, t) => sum + (t.durationMs ?? 0), 0);
    const artists: string[] = [];
    for (const t of mine) {
      if (!artists.includes(t.artistName)) artists.push(t.artistName);
    }
    const full = mine.find((t) => t.pickerName)?.pickerName;
    return {
      initials,
      name: full?.trim().split(/\s+/)[0] || initials,
      picks: mine.length,
      minutes: Math.round(totalMs / 60000),
      artists: artists.slice(0, 3),
    };
  });
}
