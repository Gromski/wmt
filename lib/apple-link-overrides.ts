// apple-link-overrides.ts — manual Apple Music link overrides for tracks the
// import cannot link automatically (quick 261207-lcc).
// Pure helper — deliberately does NOT import @/lib/db or @/lib/auth so it can
// be unit tested without a database.

import type { AppleCatalogSong } from "@/lib/apple-music-client";

// ── URL / ID parsing ────────────────────────────────────────────────────

export type ParsedAppleSongInput =
  | { ok: true; appleId: string; storefront: string | null }
  | { ok: false; error: string };

const MAX_INPUT_LENGTH = 500;
const SONG_ID_RE = /^\d{1,15}$/;
const STOREFRONT_RE = /^[a-z]{2}$/;

const UNSUPPORTED_ERROR =
  "Only Apple Music song links are supported: music.apple.com/<store>/song/... or music.apple.com/<store>/album/...?i=<song id>, or a numeric song ID.";

/**
 * Extracts the numeric catalog song ID from what an admin pasted: a song link,
 * an album link carrying ?i=<songId>, or a bare numeric ID. Strict on purpose:
 * https only, exact host music.apple.com, no port and no credentials. Error
 * messages never echo the input.
 */
export function parseAppleMusicSongInput(input: string): ParsedAppleSongInput {
  const text = input.trim();
  if (text === "") {
    return { ok: false, error: "Paste an Apple Music song link first." };
  }
  if (text.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: "That input is too long to be a song link." };
  }
  if (SONG_ID_RE.test(text)) {
    return { ok: true, appleId: text, storefront: null };
  }

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, error: UNSUPPORTED_ERROR };
  }
  if (
    url.protocol !== "https:" ||
    url.hostname !== "music.apple.com" ||
    url.port !== "" ||
    url.username !== "" ||
    url.password !== ""
  ) {
    return { ok: false, error: UNSUPPORTED_ERROR };
  }

  const segments = url.pathname.split("/").filter((s) => s !== "");
  const storefront = segments[0];
  if (!storefront || !STOREFRONT_RE.test(storefront)) {
    return { ok: false, error: UNSUPPORTED_ERROR };
  }

  if (
    segments[1] === "song" &&
    (segments.length === 3 || segments.length === 4)
  ) {
    const id = segments[segments.length - 1];
    if (SONG_ID_RE.test(id)) return { ok: true, appleId: id, storefront };
    return { ok: false, error: UNSUPPORTED_ERROR };
  }

  if (
    segments[1] === "album" &&
    (segments.length === 3 || segments.length === 4)
  ) {
    const songId = url.searchParams.get("i");
    if (songId === null) {
      return {
        ok: false,
        error:
          "That is an album link. Paste the song's own link, or an album link that ends with ?i=<song id>.",
      };
    }
    if (SONG_ID_RE.test(songId)) {
      return { ok: true, appleId: songId, storefront };
    }
    return { ok: false, error: UNSUPPORTED_ERROR };
  }

  return { ok: false, error: UNSUPPORTED_ERROR };
}

// ── Override keys ───────────────────────────────────────────────────────

/**
 * Frozen normaliser for override keys: NFKC, lowercase, collapse whitespace,
 * trim. Punctuation and qualifiers are kept. Deliberately NOT
 * normalizeForMatch from apple-catalog-match.ts: that matcher keeps changing
 * and every change would orphan stored keys.
 */
export function overrideKeyPart(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

export function overrideKey(
  sessionNumber: number,
  title: string,
  artistName: string,
): string {
  return JSON.stringify([
    sessionNumber,
    overrideKeyPart(title),
    overrideKeyPart(artistName),
  ]);
}

export type OverrideLike = {
  sessionNumber: number;
  titleKey: string;
  artistKey: string;
  appleId: string;
  isrc: string | null;
  releaseYear: number | null;
  genreNames: string;
};

function storedKey(o: {
  sessionNumber: number;
  titleKey: string;
  artistKey: string;
}): string {
  return JSON.stringify([o.sessionNumber, o.titleKey, o.artistKey]);
}

export function indexOverrides<O extends OverrideLike>(
  rows: O[],
): Map<string, O> {
  const index = new Map<string, O>();
  for (const row of rows) index.set(storedKey(row), row);
  return index;
}

/**
 * Splits playlist items that came back without a catalog relationship into
 * those a stored override covers and the rest. Input order is kept and every
 * item lands in exactly one list.
 */
export function splitMissingByOverride<
  T extends { key: number; title: string; artistName: string },
  O extends OverrideLike,
>(
  sessionNumber: number,
  missing: T[],
  index: Map<string, O>,
): { overridden: Array<{ key: number; override: O }>; remaining: T[] } {
  const overridden: Array<{ key: number; override: O }> = [];
  const remaining: T[] = [];
  for (const item of missing) {
    const override = index.get(
      overrideKey(sessionNumber, item.title, item.artistName),
    );
    if (override) overridden.push({ key: item.key, override });
    else remaining.push(item);
  }
  return { overridden, remaining };
}

/** Track fields an override supplies. Never throws on bad stored JSON. */
export function overrideTrackFields(o: OverrideLike): {
  appleId: string;
  isrc: string | null;
  releaseYear: number | null;
  genreNames: string[];
} {
  let genreNames: string[] = [];
  try {
    const parsed: unknown = JSON.parse(o.genreNames);
    if (Array.isArray(parsed)) {
      genreNames = parsed.filter((g): g is string => typeof g === "string");
    }
  } catch {
    genreNames = [];
  }
  return {
    appleId: o.appleId,
    isrc: o.isrc,
    releaseYear: o.releaseYear,
    genreNames,
  };
}

/** Metadata stored with an override, taken from the gb catalog song. */
export function catalogSongMetadata(song: AppleCatalogSong): {
  isrc: string | null;
  releaseYear: number | null;
  genreNames: string[];
} {
  const attrs = song.attributes;
  const releaseDate = attrs?.releaseDate;
  return {
    isrc: attrs?.isrc ?? null,
    releaseYear: releaseDate ? Number(releaseDate.slice(0, 4)) || null : null,
    genreNames: attrs?.genreNames ?? [],
  };
}

// ── Status classification ───────────────────────────────────────────────

export type OverrideStatus =
  | "applied"
  | "superseded"
  | "not-applied"
  | "no-matching-track";

/**
 * Compares each override with the Apple tracks currently in the archive.
 * "applied" wins when any matching track carries the override's own appleId.
 */
export function classifyOverrides<O extends OverrideLike & { id: number }>(
  overrides: O[],
  tracks: Array<{
    sessionNumber: number;
    title: string;
    artistName: string;
    appleId: string | null;
  }>,
): Map<number, OverrideStatus> {
  const byKey = new Map<string, Array<string | null>>();
  for (const t of tracks) {
    const key = overrideKey(t.sessionNumber, t.title, t.artistName);
    const list = byKey.get(key);
    if (list) list.push(t.appleId);
    else byKey.set(key, [t.appleId]);
  }

  const result = new Map<number, OverrideStatus>();
  for (const o of overrides) {
    const matches = byKey.get(storedKey(o));
    if (!matches) {
      result.set(o.id, "no-matching-track");
    } else if (matches.some((id) => id === o.appleId)) {
      result.set(o.id, "applied");
    } else if (matches.some((id) => id !== null)) {
      result.set(o.id, "superseded");
    } else {
      result.set(o.id, "not-applied");
    }
  }
  return result;
}
