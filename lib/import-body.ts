// import-body.ts — pure, no I/O. Parses and validates the POST /api/import
// request body (WR-07). The route reads the body as text and hands it here so
// a malformed admin call is a clear 400 rather than an unhandled 500, and a
// junk token can never reach the outbound Music-User-Token header.

/** Longest Music-User-Token accepted (real tokens are a few KB of base64). */
export const MAX_MUSIC_USER_TOKEN = 8192;

export type ImportBodyResult =
  | { ok: true; musicUserToken: string }
  | { ok: false; error: string };

// Printable ASCII only (0x21-0x7E): no spaces, CR/LF, controls or non-ASCII.
const HEADER_SAFE_TOKEN = /^[\x21-\x7e]+$/;

export function parseImportBody(raw: string): ImportBodyResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Invalid JSON" };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: "Missing musicUserToken" };
  }

  const token = (parsed as { musicUserToken?: unknown }).musicUserToken;
  if (typeof token !== "string" || token === "") {
    return { ok: false, error: "Missing musicUserToken" };
  }

  if (token.length > MAX_MUSIC_USER_TOKEN || !HEADER_SAFE_TOKEN.test(token)) {
    return { ok: false, error: "Invalid musicUserToken" };
  }

  return { ok: true, musicUserToken: token };
}
