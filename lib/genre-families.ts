// lib/genre-families.ts — Phase 5 SC-6 (RESEARCH Pattern 8).
// Groups the app's canonical genres (the outputs of GENRE_MAP and
// APPLE_GENRE_MAP in lib/genre-whitelist.ts, plus the "Unspecified" bucket)
// into 8 radar families + "Other". Pure, no imports, so the test harness can
// run under `npx tsx` without touching the DB.
//
// genre-families.test.ts asserts every canonical genre appears here — add a
// genre to the whitelist and that test fails loudly until it is filed.

/** The 8 radar axes, in order from 12 o'clock clockwise. "Other" is not an axis. */
export const FAMILIES = [
  "Soul & funk",
  "Rock",
  "Electronic",
  "Hip-hop",
  "Jazz",
  "Pop & new wave",
  "Folk & blues",
  "Reggae & world",
] as const;

export type Family = (typeof FAMILIES)[number];
export type FamilyOrOther = Family | "Other";

export const GENRE_FAMILY: Record<string, FamilyOrOther> = {
  // Soul & funk
  Soul: "Soul & funk",
  Funk: "Soul & funk",
  Disco: "Soul & funk",
  "R&B": "Soul & funk",
  Afrobeat: "Soul & funk",
  // Rock
  Rock: "Rock",
  Alternative: "Rock",
  Indie: "Rock",
  "Post-Punk": "Rock",
  Punk: "Rock",
  Metal: "Rock",
  Psychedelic: "Rock",
  // Electronic
  Electronic: "Electronic",
  House: "Electronic",
  Techno: "Electronic",
  Dance: "Electronic",
  "Drum & Bass": "Electronic",
  Dubstep: "Electronic",
  "Trip-Hop": "Electronic",
  Ambient: "Electronic",
  Chillout: "Electronic",
  Experimental: "Electronic",
  // Hip-hop
  "Hip-Hop": "Hip-hop",
  // Jazz
  Jazz: "Jazz",
  // Pop & new wave
  Pop: "Pop & new wave",
  "New Wave": "Pop & new wave",
  "Synth-Pop": "Pop & new wave",
  // Folk & blues
  Folk: "Folk & blues",
  "Singer-Songwriter": "Folk & blues",
  Blues: "Folk & blues",
  Country: "Folk & blues",
  // Reggae & world
  Reggae: "Reggae & world",
  World: "Reggae & world",
  Latin: "Reggae & world",
  // Other (not a radar axis)
  Classical: "Other",
  Unspecified: "Other",
};

/** Family for a canonical genre; unknown or null genres file under Other. */
export function familyOf(genre: string | null | undefined): FamilyOrOther {
  if (!genre) return "Other";
  return Object.hasOwn(GENRE_FAMILY, genre) ? GENRE_FAMILY[genre] : "Other";
}

function zeroShares(): Record<Family, number> {
  return Object.fromEntries(FAMILIES.map((f) => [f, 0])) as Record<
    Family,
    number
  >;
}

/**
 * Share of a person's tracks that fall in each of the 8 axis families.
 * The denominator is ALL their tracks (Other and Unspecified included), so
 * the shares are the person's real mix, not renormalised to the axes.
 * An empty breakdown is all zeros.
 */
export function familyShares(
  genreBreakdown: { genre: string; count: number }[],
): Record<Family, number> {
  const shares = zeroShares();
  const total = genreBreakdown.reduce((sum, g) => sum + g.count, 0);
  if (total === 0) return shares;
  for (const { genre, count } of genreBreakdown) {
    const family = familyOf(genre);
    if (family !== "Other") shares[family] += count / total;
  }
  return shares;
}

/** Mean share per family across the given people. */
export function shopAverage(
  list: Record<Family, number>[],
): Record<Family, number> {
  const average = zeroShares();
  if (list.length === 0) return average;
  for (const family of FAMILIES) {
    average[family] =
      list.reduce((sum, shares) => sum + shares[family], 0) / list.length;
  }
  return average;
}

/**
 * The radar's shared scale: the largest single family share across all the
 * people. Never computed per card, or the four radars stop being comparable.
 */
export function sharedMax(list: Record<Family, number>[]): number {
  let max = 0;
  for (const shares of list) {
    for (const family of FAMILIES) {
      if (shares[family] > max) max = shares[family];
    }
  }
  return max;
}
