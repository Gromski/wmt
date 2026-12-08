// lib/shelf-stats.ts — Phase 5 SC-6 (05-14). Pure derivations for the year
// shelf, its trend lines and the trivia wall. No DB, no I/O: everything is
// computed from WallRow[] so the tests run under `npx tsx` and every number
// on the page traces back to the rows.

import { type FamilyOrOther, familyOf } from "./genre-families";
import { buildRepeatIndex, repeatKey } from "./repeats";
import type { WallRow } from "./wall-data";

/** UTC year of a session date, the same reading the page uses for "since". */
function sessionYear(row: WallRow): number | null {
  return row.sessionDateMs === null
    ? null
    : new Date(row.sessionDateMs).getUTCFullYear();
}

function average(values: number[]): number | null {
  return values.length === 0
    ? null
    : Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export type YearCover = {
  artworkUrl: string; // validated Apple template; render via artworkUrl()
  title: string;
  artistName: string;
  sessionNumber: number;
};

export type YearSlot = {
  initials: string;
  name: string;
  picks: number;
  topFamily: FamilyOrOther | null;
  avgReleaseYear: number | null;
  covers: YearCover[];
};

export type YearColumn = {
  year: number;
  slots: YearSlot[];
};

const MAX_COVERS = 5;

/**
 * One column per distinct session year, ascending, with a slot for each person
 * who picked that year (people with no picks in a year get no slot). Slots keep
 * the order people first appear in the rows.
 */
export function yearShelf(rows: WallRow[]): YearColumn[] {
  const people: string[] = [];
  const byYear = new Map<number, Map<string, WallRow[]>>();
  for (const row of rows) {
    const year = sessionYear(row);
    if (year === null) continue;
    if (!people.includes(row.initials)) people.push(row.initials);
    const perPerson = byYear.get(year) ?? new Map<string, WallRow[]>();
    const list = perPerson.get(row.initials) ?? [];
    list.push(row);
    perPerson.set(row.initials, list);
    byYear.set(year, perPerson);
  }

  return [...byYear.keys()]
    .sort((a, b) => a - b)
    .map((year) => {
      const perPerson = byYear.get(year) ?? new Map<string, WallRow[]>();
      const slots: YearSlot[] = [];
      for (const initials of people) {
        const picks = perPerson.get(initials);
        if (!picks || picks.length === 0) continue;
        slots.push({
          initials,
          name: picks[0].name,
          picks: picks.length,
          topFamily: topFamily(picks),
          avgReleaseYear: average(
            picks
              .map((p) => p.releaseYear)
              .filter((y): y is number => y !== null),
          ),
          covers: coversOf(picks),
        });
      }
      return { year, slots };
    });
}

/** The most-picked genre family; ties go to the family seen first. */
function topFamily(picks: WallRow[]): FamilyOrOther | null {
  const counts = new Map<FamilyOrOther, number>();
  for (const pick of picks) {
    if (!pick.genre) continue;
    const family = familyOf(pick.genre);
    counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  let best: FamilyOrOther | null = null;
  let bestCount = 0;
  for (const [family, count] of counts) {
    if (count > bestCount) {
      best = family;
      bestCount = count;
    }
  }
  return best;
}

function coversOf(picks: WallRow[]): YearCover[] {
  const seen = new Set<string>();
  const covers: YearCover[] = [];
  for (const pick of picks) {
    if (!pick.artworkUrl || seen.has(pick.artworkUrl)) continue;
    seen.add(pick.artworkUrl);
    covers.push({
      artworkUrl: pick.artworkUrl,
      title: pick.title,
      artistName: pick.artistName,
      sessionNumber: pick.sessionNumber,
    });
    if (covers.length === MAX_COVERS) break;
  }
  return covers;
}

export type TrendKind =
  | "getting newer"
  | "digging further back"
  | "holding steady";

export type TrendLine = {
  kind: TrendKind;
  /** Average release year in the person's first active year. */
  a: number;
  /** Average release year in the person's last active year. */
  b: number;
  fromYear: number;
  toYear: number;
};

/**
 * Sketch 005's trend rule: the person's average release year in their first
 * active year against their last. A change under 3 years reads as steady.
 * Null when the person has no dated picks with a release year.
 */
export function trendLine(rows: WallRow[], initials: string): TrendLine | null {
  const byYear = new Map<number, number[]>();
  for (const row of rows) {
    if (row.initials !== initials || row.releaseYear === null) continue;
    const year = sessionYear(row);
    if (year === null) continue;
    const list = byYear.get(year) ?? [];
    list.push(row.releaseYear);
    byYear.set(year, list);
  }
  const years = [...byYear.keys()].sort((x, y) => x - y);
  if (years.length === 0) return null;
  const fromYear = years[0];
  const toYear = years[years.length - 1];
  const a = average(byYear.get(fromYear) ?? []) ?? 0;
  const b = average(byYear.get(toYear) ?? []) ?? 0;
  const change = b - a;
  const kind: TrendKind =
    Math.abs(change) < 3
      ? "holding steady"
      : change > 0
        ? "getting newer"
        : "digging further back";
  return { kind, a, b, fromYear, toYear };
}

export type TriviaSticker = {
  key: string;
  /** Initials of the person the fact belongs to, or null for a group fact. */
  who: string | null;
  /** Session the sticker opens, or null when the fact is not about one. */
  sessionNumber: number | null;
  big: string;
  head: string;
  body: string;
};

const NUMBER_WORDS = ["zero", "one", "two", "three", "four"];

const firstOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** m:ss from milliseconds. */
function mmss(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** "a", "a and b", "a, b and c". */
function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** The row with the strictly largest (or smallest) value; ties keep the earliest. */
function extreme(
  rows: WallRow[],
  value: (row: WallRow) => number | null,
  direction: "max" | "min",
): WallRow | null {
  let best: WallRow | null = null;
  let bestValue = 0;
  for (const row of rows) {
    const v = value(row);
    if (v === null) continue;
    if (
      best === null ||
      (direction === "max" ? v > bestValue : v < bestValue)
    ) {
      best = row;
      bestValue = v;
    }
  }
  return best;
}

/** The person with the strictly highest count; ties go to the earlier person. */
function topPerson(
  people: string[],
  counts: Map<string, number>,
): { initials: string; n: number } | null {
  let best: { initials: string; n: number } | null = null;
  for (const initials of people) {
    const n = counts.get(initials) ?? 0;
    if (n > 0 && (best === null || n > best.n)) best = { initials, n };
  }
  return best;
}

/**
 * The shop's bargain-bin trivia: every sticker is a fact computed from the
 * rows, so only facts the data supports are returned. Only the "wry" closing
 * lines are templated text; every number comes from the rows. Repeats use
 * lib/repeats (repeatKey / buildRepeatIndex), the same notion of "the same
 * song" the rest of the app uses.
 */
export function trivia(rows: WallRow[]): TriviaSticker[] {
  if (rows.length === 0) return [];

  // Rows in archive order, whatever order they arrive in.
  const ordered = [...rows].sort(
    (a, b) => a.sessionNumber - b.sessionNumber || a.position - b.position,
  );
  const nameOf = new Map<string, string>();
  const people: string[] = [];
  for (const row of ordered) {
    if (!nameOf.has(row.initials)) {
      nameOf.set(row.initials, row.name);
      people.push(row.initials);
    }
  }
  const first = (initials: string) => firstOf(nameOf.get(initials) ?? initials);
  const sessions = [...new Set(ordered.map((r) => r.sessionNumber))];
  const stickers: TriviaSticker[] = [];

  // Repeats: songs picked in 2+ distinct sessions, most-replayed first.
  const index = buildRepeatIndex(ordered);
  const occurrences = new Map<string, WallRow[]>();
  for (const row of ordered) {
    const key = repeatKey(row.title, row.artistName);
    if (!index.has(key)) continue;
    const list = occurrences.get(key) ?? [];
    list.push(row);
    occurrences.set(key, list);
  }
  const repeats = [...occurrences.entries()]
    .map(([key, list]) => ({ list, sessions: index.get(key) ?? [] }))
    .sort(
      (a, b) =>
        b.sessions.length - a.sessions.length || a.sessions[0] - b.sessions[0],
    );
  const quoteTitle = (title: string) => title.replace(/\s*\(.*\)/, "");

  const top = repeats[0];
  if (top) {
    const lead = top.list[0];
    const sameP = new Set(top.list.map((r) => r.initials)).size === 1;
    stickers.push({
      key: "replayed",
      who: lead.initials,
      sessionNumber: top.sessions[top.sessions.length - 1],
      big: `${top.sessions.length}×`,
      head: `“${quoteTitle(lead.title)}” — ${lead.artistName}`,
      body: `${sameP ? `${first(lead.initials)} has` : "It's been"} picked it in sessions ${joinList(top.sessions.map(String))}. The most-replayed record in the shop.`,
    });
  }

  // Encores: songs one person keeps going back to themselves.
  const encores = new Map<string, number>();
  for (const { list } of repeats) {
    const owners = new Set(list.map((r) => r.initials));
    if (owners.size === 1) {
      const who = list[0].initials;
      encores.set(who, (encores.get(who) ?? 0) + 1);
    }
  }
  const encore = topPerson(people, encores);
  if (encore) {
    stickers.push({
      key: "encore",
      who: encore.initials,
      sessionNumber: null,
      big: `${encore.n}`,
      head: `${plural(encore.n, "song", "songs")} ${first(encore.initials)} has played more than once`,
      body: `Of the ${repeats.length} ${plural(repeats.length, "repeat", "repeats")} in the archive, ${encore.n} ${plural(encore.n, "is", "are")} ${first(encore.initials)} going back for seconds. Encore merchant.`,
    });
  }

  // Same title, different song, same session.
  for (const session of sessions) {
    const byTitle = new Map<string, WallRow[]>();
    for (const row of ordered) {
      if (row.sessionNumber !== session) continue;
      const key = row.title.trim().toLowerCase();
      byTitle.set(key, [...(byTitle.get(key) ?? []), row]);
    }
    const hit = [...byTitle.values()].find(
      (group) =>
        group.length > 1 &&
        new Set(group.map((r) => r.artistName.trim().toLowerCase())).size > 1,
    );
    if (!hit) continue;
    stickers.push({
      key: "twin",
      who: hit[hit.length - 1].initials,
      sessionNumber: session,
      big: `${hit.length}`,
      head: `${hit.length === 2 ? "Two" : hit.length} songs called “${hit[0].title}” in one round`,
      body: `Session ${session}: ${hit.map((r) => `${first(r.initials)} played ${r.artistName}`).join(", then ")}.`,
    });
    break;
  }

  // Songs picked by more than one person.
  const cross = repeats.filter(
    ({ list }) => new Set(list.map((r) => r.initials)).size > 1,
  );
  if (cross.length === 1) {
    const { list, sessions: when } = cross[0];
    const firstByPerson = new Map<string, WallRow>();
    for (const row of list) {
      if (!firstByPerson.has(row.initials))
        firstByPerson.set(row.initials, row);
    }
    stickers.push({
      key: "cross",
      who: list[list.length - 1].initials,
      sessionNumber: when[when.length - 1],
      big: "↻",
      head: `“${quoteTitle(list[0].title)}” — the only song ${firstByPerson.size === 2 ? "two people" : `${firstByPerson.size} people`} picked`,
      body: `${joinList([...firstByPerson.values()].map((r) => `${first(r.initials)} in session ${r.sessionNumber}`))}. Either homage or nobody was listening.`,
    });
  } else if (cross.length > 1) {
    stickers.push({
      key: "cross",
      who: null,
      sessionNumber: null,
      big: `${cross.length}`,
      head: "songs more than one of you have picked",
      body: `${joinList(cross.slice(0, 3).map(({ list }) => `“${quoteTitle(list[0].title)}”`))}${cross.length > 3 ? " and more" : ""}. Great minds.`,
    });
  }

  // Longest pick.
  const durationOf = (r: WallRow) =>
    r.durationMs !== null && r.durationMs > 0 ? r.durationMs : null;
  const longest = extreme(ordered, durationOf, "max");
  if (longest?.durationMs) {
    stickers.push({
      key: "longest",
      who: longest.initials,
      sessionNumber: longest.sessionNumber,
      big: mmss(longest.durationMs),
      head: `${longest.artistName} — “${longest.title}”`,
      body: `${first(longest.initials)}'s pick in session ${longest.sessionNumber} is the longest in the archive. Pop the kettle on.`,
    });
  }

  // Total time on the most-replayed song.
  if (top) {
    const total = top.list.reduce((sum, r) => sum + (durationOf(r) ?? 0), 0);
    if (total > 0) {
      const lead = top.list[0];
      stickers.push({
        key: "chameleon",
        who: lead.initials,
        sessionNumber: top.sessions[top.sessions.length - 1],
        big: mmss(total),
        head: `of “${quoteTitle(lead.title)}” across ${top.sessions.length} sessions`,
        body: `All ${top.list.length} picks of ${lead.artistName}, added up. That is a lot of one song.`,
      });
    }
  }

  // Shortest pick.
  const shortest = extreme(ordered, durationOf, "min");
  if (shortest?.durationMs) {
    stickers.push({
      key: "shortest",
      who: shortest.initials,
      sessionNumber: shortest.sessionNumber,
      big: mmss(shortest.durationMs),
      head: `${shortest.artistName} — “${shortest.title}”`,
      body: `The shortest pick, from ${first(shortest.initials)} in session ${shortest.sessionNumber}. In and out.`,
    });
  }

  // Oldest record.
  const oldest = extreme(ordered, (r) => r.releaseYear, "min");
  if (oldest?.releaseYear != null) {
    stickers.push({
      key: "oldest",
      who: oldest.initials,
      sessionNumber: oldest.sessionNumber,
      big: `${oldest.releaseYear}`,
      head: `${oldest.artistName} — “${oldest.title}”`,
      body: `The oldest record in the shop, dug out by ${first(oldest.initials)} for session ${oldest.sessionNumber}.`,
    });
  }

  // Widest year span inside one session.
  let widest: {
    session: number;
    lo: number;
    hi: number;
    picks: number;
  } | null = null;
  for (const session of sessions) {
    const years = ordered
      .filter((r) => r.sessionNumber === session && r.releaseYear !== null)
      .map((r) => r.releaseYear as number);
    if (years.length === 0) continue;
    const lo = Math.min(...years);
    const hi = Math.max(...years);
    if (widest === null || hi - lo > widest.hi - widest.lo) {
      widest = { session, lo, hi, picks: years.length };
    }
  }
  if (widest && widest.hi > widest.lo) {
    stickers.push({
      key: "span",
      who: null,
      sessionNumber: widest.session,
      big: `${widest.hi - widest.lo} yrs`,
      head: `Session ${widest.session}`,
      body: `The widest session: ${widest.lo} to ${widest.hi} across ${widest.picks} picks.`,
    });
  }

  // Artists every person has picked.
  if (people.length >= 2) {
    const byArtist = new Map<string, WallRow[]>();
    for (const row of ordered) {
      const key = row.artistName.trim().toLowerCase();
      byArtist.set(key, [...(byArtist.get(key) ?? []), row]);
    }
    const everyone = [...byArtist.values()].filter(
      (list) => new Set(list.map((r) => r.initials)).size === people.length,
    );
    if (everyone.length > 0) {
      const names = everyone.map((list) => list[0].artistName);
      const all =
        people.length === 2
          ? "both of you"
          : `all ${NUMBER_WORDS[people.length] ?? people.length} of you`;
      const single = everyone.length === 1 ? everyone[0] : null;
      stickers.push({
        key: "everyone",
        who: null,
        sessionNumber: single ? single[0].sessionNumber : null,
        big: `${people.length}/${people.length}`,
        head:
          names.length > 3
            ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`
            : names.join(", "),
        body: single
          ? `The only artist ${all} have picked: ${joinList(
              people.map((p) => {
                const pick = single.find((r) => r.initials === p);
                return `${first(p)} (“${pick?.title ?? ""}”)`;
              }),
            )}.`
          : `${names.length} artists ${all} have picked.`,
      });
    }
  }

  // Fresh releases: out in the session's year or the year before.
  const fresh = new Map<string, number>();
  for (const row of ordered) {
    const year = sessionYear(row);
    if (year === null || row.releaseYear === null) continue;
    if (row.releaseYear >= year - 1) {
      fresh.set(row.initials, (fresh.get(row.initials) ?? 0) + 1);
    }
  }
  const freshTop = topPerson(people, fresh);
  if (freshTop) {
    const others = people
      .filter((p) => p !== freshTop.initials)
      .map((p) => `${first(p)} ${fresh.get(p) ?? 0}`);
    stickers.push({
      key: "fresh",
      who: freshTop.initials,
      sessionNumber: null,
      big: `${freshTop.n}`,
      head: `brand-new ${plural(freshTop.n, "record", "records")} from ${first(freshTop.initials)}`,
      body: `Picks released that year or the year before.${others.length > 0 ? ` ${others.join(", ")}.` : ""}`,
    });
  }

  // Attendance.
  const attended = new Map<string, Set<number>>();
  for (const row of ordered) {
    const set = attended.get(row.initials) ?? new Set<number>();
    set.add(row.sessionNumber);
    attended.set(row.initials, set);
  }
  const everPresent = people.filter(
    (p) => (attended.get(p)?.size ?? 0) === sessions.length,
  );
  const missers = people.filter((p) => !everPresent.includes(p));
  stickers.push({
    key: "attendance",
    who: missers[0] ?? null,
    sessionNumber: null,
    big: `${everPresent.length}/${people.length}`,
    head: "perfect attendance",
    body: `${
      everPresent.length > 0
        ? `${joinList(everPresent.map(first))} ${plural(everPresent.length, "has", "have")} made all ${sessions.length}.`
        : `Nobody has made all ${sessions.length}.`
    }${missers
      .map((p) => {
        const missed = sessions.filter((n) => !attended.get(p)?.has(n));
        return ` ${first(p)} missed ${plural(missed.length, "session", "sessions")} ${joinList(missed.map(String))}.`;
      })
      .join("")}`,
  });

  // Artists that only ever appear once.
  const perArtist = new Map<string, number>();
  for (const row of ordered) {
    const key = row.artistName.trim().toLowerCase();
    perArtist.set(key, (perArtist.get(key) ?? 0) + 1);
  }
  const once = [...perArtist.values()].filter((n) => n === 1).length;
  if (once > 0) {
    const pct = Math.round((once / perArtist.size) * 100);
    stickers.push({
      key: "once",
      who: null,
      sessionNumber: null,
      big: `${pct}%`,
      head: "of artists only ever appear once",
      body: `${once} of ${perArtist.size}. ${pct >= 50 ? "A group that does not like to repeat itself." : "The rest keep coming back."}`,
    });
  }

  // Genres only one person has touched.
  if (people.length >= 2) {
    const genrePeople = new Map<string, Set<string>>();
    for (const row of ordered) {
      if (!row.genre || row.genre === "Unspecified") continue;
      const set = genrePeople.get(row.genre) ?? new Set<string>();
      set.add(row.initials);
      genrePeople.set(row.genre, set);
    }
    const exclusive = new Map<string, string[]>();
    for (const [genre, set] of genrePeople) {
      if (set.size !== 1) continue;
      const who = [...set][0];
      exclusive.set(who, [...(exclusive.get(who) ?? []), genre]);
    }
    const exclTop = topPerson(
      people,
      new Map([...exclusive].map(([p, list]) => [p, list.length])),
    );
    if (exclTop) {
      const list = exclusive.get(exclTop.initials) ?? [];
      stickers.push({
        key: "exclusive",
        who: exclTop.initials,
        sessionNumber: null,
        big: `${exclTop.n}`,
        head: `${plural(exclTop.n, "genre", "genres")} only ${first(exclTop.initials)} has touched`,
        body: `${list.slice(0, 5).join(", ")}${list.length > 5 ? "…" : ""}`,
      });
    }
  }

  // Longest session runtime.
  const runtime = new Map<number, number>();
  for (const row of ordered) {
    runtime.set(
      row.sessionNumber,
      (runtime.get(row.sessionNumber) ?? 0) + (durationOf(row) ?? 0),
    );
  }
  let longestRun: { session: number; ms: number } | null = null;
  for (const [session, ms] of runtime) {
    if (ms > 0 && (longestRun === null || ms > longestRun.ms)) {
      longestRun = { session, ms };
    }
  }
  if (longestRun) {
    stickers.push({
      key: "run",
      who: null,
      sessionNumber: longestRun.session,
      big: `${Math.round(longestRun.ms / 60000)} min`,
      head: `Session ${longestRun.session}`,
      body: "The longest session on record. Somebody brought prog.",
    });
  }

  // Longest gap between sessions.
  const dated = sessions
    .map((n) => ({
      n,
      ms: ordered.find((r) => r.sessionNumber === n)?.sessionDateMs ?? null,
    }))
    .filter((s): s is { n: number; ms: number } => s.ms !== null)
    .sort((a, b) => a.ms - b.ms);
  let gap: { a: number; b: number; days: number } | null = null;
  for (let i = 1; i < dated.length; i++) {
    const days = Math.round((dated[i].ms - dated[i - 1].ms) / 864e5);
    if (gap === null || days > gap.days) {
      gap = { a: dated[i - 1].n, b: dated[i].n, days };
    }
  }
  if (gap && gap.days > 0) {
    stickers.push({
      key: "gap",
      who: null,
      sessionNumber: gap.b,
      big: `${gap.days} days`,
      head: `between sessions ${gap.a} and ${gap.b}`,
      body: "The longest silence. Nobody is pointing fingers.",
    });
  }

  // Lead-offs: who played the first pick of the night.
  const leadOffs = new Map<string, number>();
  for (const session of sessions) {
    const opener = ordered.find((r) => r.sessionNumber === session);
    if (opener) {
      leadOffs.set(opener.initials, (leadOffs.get(opener.initials) ?? 0) + 1);
    }
  }
  const leadTop = topPerson(people, leadOffs);
  if (leadTop) {
    const others = people
      .filter((p) => p !== leadTop.initials)
      .map((p) => `${first(p)} ${leadOffs.get(p) ?? 0}`);
    stickers.push({
      key: "lead",
      who: leadTop.initials,
      sessionNumber: null,
      big: `${leadTop.n}`,
      head: `${plural(leadTop.n, "session", "sessions")} opened by ${first(leadTop.initials)}`,
      body: `First pick of the night.${others.length > 0 ? ` ${others.join(", ")}.` : ""}`,
    });
  }

  return stickers;
}
