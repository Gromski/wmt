// listen-platform.ts — the visitor's listening-platform preference, as pure
// logic. No DOM access at import time, relative imports only so the test runs
// bare under tsx and the module is safe in the client bundle.
//
// Attribute contract, shared with app/globals.css and ListenPlatformToggle:
// <html data-listen="spotify"> means Spotify is chosen, an absent attribute
// means Apple Music (the default), and a link anchor that only applies to one
// choice carries data-listen-variant="apple" | "spotify". The server renders
// the link for BOTH choices; CSS hides the one that was not chosen.

export const PLATFORMS = ["apple", "spotify"] as const;
export type Platform = (typeof PLATFORMS)[number];

/** Apple Music stays the default, matching the app before the preference. */
export const DEFAULT_PLATFORM: Platform = "apple";

/** Computes a value for each platform: { apple: fn("apple"), spotify: ... }. */
export function byPlatform<T>(fn: (p: Platform) => T): Record<Platform, T> {
  return { apple: fn("apple"), spotify: fn("spotify") };
}

/**
 * The anchors a link surface should render for a pair of per-platform choices.
 * A single non-null choice, or two choices that resolve to the same href
 * (Apple-only, Spotify-only or YouTube-only tracks), give ONE untagged entry.
 * Two different hrefs give two entries, apple first, tagged with the choice
 * that shows them. Nothing to link gives [].
 */
export function platformVariants<L extends { href: string }>(
  links: Record<Platform, L | null>,
): { variant: Platform | null; link: L }[] {
  const { apple, spotify } = links;
  if (apple && spotify) {
    if (apple.href === spotify.href) return [{ variant: null, link: apple }];
    return [
      { variant: "apple", link: apple },
      { variant: "spotify", link: spotify },
    ];
  }
  const only = apple ?? spotify;
  return only ? [{ variant: null, link: only }] : [];
}

/** localStorage key holding the visitor's choice ("apple" | "spotify"). */
export const PLATFORM_STORAGE_KEY = "wmt-listen-platform";

/**
 * Normalises a stored or attribute value. Only the exact lowercase "spotify"
 * is honoured; anything else is the default, so no stored value can do more
 * than pick between the two fixed choices (T-261209-r26-02).
 */
export function parsePlatform(raw: string | null | undefined): Platform {
  return raw === "spotify" ? "spotify" : DEFAULT_PLATFORM;
}

/**
 * Blocking pre-paint script (inlined first in <body>): copies a stored
 * "spotify" onto <html data-listen> before the header and deck paint, so a
 * Spotify visitor never sees an Apple label flash. One try/catch statement; a
 * blocked or throwing localStorage (Safari private mode) is swallowed. Only
 * the fixed literal "spotify" ever reaches the DOM. Built at import time from
 * repo constants via JSON.stringify and references bare `localStorage` and
 * `document` so the tests can inject stubs through new Function parameters.
 */
export const PLATFORM_INIT_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(
  PLATFORM_STORAGE_KEY,
)})===${JSON.stringify("spotify")}){document.documentElement.setAttribute(${JSON.stringify(
  "data-listen",
)},${JSON.stringify("spotify")})}}catch(e){}`;
