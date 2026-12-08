import { Suspense } from "react";
import { HeadToHead } from "@/components/analytics/HeadToHead";
import {
  ShowFilter,
  ShowFilterFallback,
} from "@/components/analytics/ShowFilter";
import { StaffCard } from "@/components/analytics/StaffCard";
import { TriviaWall } from "@/components/analytics/TriviaWall";
import { WildcardBin } from "@/components/analytics/WildcardBin";
import { YearShelf, type YearTrend } from "@/components/analytics/YearShelf";
import { getAnalyticsData } from "@/lib/analytics";
import {
  FAMILIES,
  familyShares,
  sharedMax,
  shopAverage,
} from "@/lib/genre-families";
import { trendLine, trivia, yearShelf } from "@/lib/shelf-stats";
import { divergenceRanking, pairBreakdown } from "@/lib/similarity";
import { buildStaffFacts } from "@/lib/staff-card";
import { firstName } from "@/lib/utils";
import { getWallRows } from "@/lib/wall-data";
import { computeWrappedStats } from "@/lib/wrapped";

// Public RSC — no auth gate (ANALYTICS-01/ACCESS-04/D-13), no cache directive
// (RESEARCH Pitfall 1 — the Cache Components flag is not enabled app-wide;
// this route has no dynamic Request APIs so it already qualifies for Next's
// default automatic static rendering, exactly like /sessions).
//
// Phase 5 (SC-6, D-03, D-16): the page is the shop's staff-picks wall. The
// Phase 4 taste-profile and Wrapped sections are replaced by one staff card
// per person; the stats modules (getAnalyticsData, computeWrappedStats,
// divergenceRanking) are consumed unchanged. The Phase 4 group overview is
// replaced in place by the shelf dividers (05-13, D-03/D-16): head-to-head on
// the D-18 overlap and the wildcard bin.

const COUNT_WORDS = ["Zero", "One", "Two", "Three", "Four"];

export default async function AnalyticsPage() {
  const data = await getAnalyticsData();
  const { contributors } = data;

  if (contributors.length === 0) {
    return (
      <main className="@container mx-auto max-w-[1120px] px-6 pt-12 pb-16">
        <h1 className="font-heading text-2xl font-black uppercase">
          No staff picks yet
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Staff cards appear once sessions are imported and tagged.
        </p>
      </main>
    );
  }

  const wallRows = await getWallRows();

  const people = contributors.map((c) => ({
    initials: c.initials,
    name: c.name,
  }));
  const ranking = divergenceRanking(contributors);
  const wrapped = computeWrappedStats(data);

  // One shared radar scale: every card plots share / sharedMax, against the
  // same shop average, so the four shapes are directly comparable.
  const sharesByPerson = contributors.map((c) =>
    familyShares(c.genreBreakdown),
  );
  const average = shopAverage(sharesByPerson);
  const max = sharedMax(sharesByPerson);

  // Staff-card facts, one per person; the wildcard rank is the person's
  // position in divergenceRanking (1 = furthest from the group centroid).
  const totalSessions = new Set(wallRows.map((r) => r.sessionNumber)).size;
  const factsByPerson = contributors.map((c) => {
    const stats = wrapped.find((w) => w.initials === c.initials);
    return stats
      ? buildStaffFacts({
          initials: c.initials,
          rows: wallRows.filter((r) => r.initials === c.initials),
          wrapped: stats,
          divergenceRank:
            ranking.findIndex((r) => r.initials === c.initials) + 1,
          allRows: wallRows,
          totalSessions,
        })
      : null;
  });

  // Head-to-head: the six pairs on the D-18 overlap (genre / era / artist
  // blend), ranked by score. Each pair also carries its bridge (the family
  // each person over-indexes on against the other, from the same family
  // shares as the radars) and the artists they both picked, with a cover.
  const coverByArtist = new Map<string, string>();
  for (const row of wallRows) {
    if (row.artworkUrl && !coverByArtist.has(row.artistName)) {
      coverByArtist.set(row.artistName, row.artworkUrl);
    }
  }
  const pairs = contributors
    .flatMap((ca, i) =>
      contributors.slice(i + 1).map((cb, k) => {
        const sharesA = sharesByPerson[i];
        const sharesB = sharesByPerson[i + 1 + k];
        let aMore: (typeof FAMILIES)[number] = FAMILIES[0];
        let bMore: (typeof FAMILIES)[number] = FAMILIES[0];
        for (const family of FAMILIES) {
          const diff = sharesA[family] - sharesB[family];
          if (diff > sharesA[aMore] - sharesB[aMore]) aMore = family;
          if (diff < sharesA[bMore] - sharesB[bMore]) bMore = family;
        }
        const shared = Object.keys(ca.artistVector)
          .filter((artist) => artist in cb.artistVector)
          .map((artist) => ({
            artist,
            n: ca.artistVector[artist] + cb.artistVector[artist],
            cover: coverByArtist.get(artist) ?? null,
          }))
          .sort((p, q) => q.n - p.n || p.artist.localeCompare(q.artist));
        return {
          a: ca.initials,
          b: cb.initials,
          ...pairBreakdown(ca, cb),
          bridge: { aMore, bMore },
          shared,
        };
      }),
    )
    .sort((p, q) => q.score - p.score)
    .map((pair, index) => ({ ...pair, rank: index + 1 }));

  // Decade strip axis and scale are shared so the four strips are comparable.
  const decadeStarts = wallRows
    .map((r) => r.releaseYear)
    .filter((y): y is number => y !== null)
    .map((y) => Math.floor(y / 10) * 10);
  const lastDecade = Math.max(2020, ...decadeStarts);
  const decades: string[] = [];
  for (let d = 1940; d <= lastDecade; d += 10) decades.push(String(d));
  const decadeMax = Math.max(
    0,
    ...factsByPerson.flatMap((f) => Object.values(f?.decadeCounts ?? {})),
  );

  // Year shelf: one column per session year, a trend line per person.
  const yearColumns = yearShelf(wallRows);
  const trends: YearTrend[] = contributors.flatMap((c) => {
    const trend = trendLine(wallRows, c.initials);
    return trend
      ? [{ initials: c.initials, firstName: firstName(c.name), trend }]
      : [];
  });

  const recommendations = data.attributedRows.length;
  const sessionCount = new Set(data.attributedRows.map((r) => r.sessionNumber))
    .size;
  const datedMs = wallRows
    .map((r) => r.sessionDateMs)
    .filter((ms): ms is number => ms !== null);
  const sinceYear =
    datedMs.length > 0 ? new Date(Math.min(...datedMs)).getUTCFullYear() : null;
  const staffWord =
    COUNT_WORDS[contributors.length] ?? String(contributors.length);
  const strapline = `${staffWord} staff, ${recommendations} recommendations, ${sessionCount} sessions${
    sinceYear !== null ? ` since ${sinceYear}` : ""
  }. Ask at the counter.`;

  return (
    <main className="@container mx-auto max-w-[1120px] px-6 pt-12 pb-16">
      <h1 className="inline-block bg-foreground px-4 pt-2.5 pb-1.5 font-display text-[clamp(34px,6cqi,72px)] font-black uppercase leading-[0.9] tracking-[-2px] text-background shadow-[6px_6px_0_var(--shop-accent)]">
        Staff Picks
      </h1>
      <p className="mt-5 font-serif text-lg italic text-muted-foreground">
        {strapline}
      </p>

      <Suspense fallback={<ShowFilterFallback />}>
        <ShowFilter />
      </Suspense>

      <section className="staff-grid mt-10 grid grid-cols-1 gap-[26px] @min-[980px]:grid-cols-2">
        {contributors.map((contributor, index) => {
          const facts = factsByPerson[index];
          if (!facts) return null;
          return (
            <StaffCard
              key={contributor.initials}
              facts={facts}
              shares={sharesByPerson[index]}
              average={average}
              max={max}
              decades={decades}
              decadeMax={decadeMax}
            />
          );
        })}
      </section>

      <HeadToHead people={people} pairs={pairs}>
        <WildcardBin ranking={ranking} />
      </HeadToHead>

      <YearShelf columns={yearColumns} trends={trends} />

      <TriviaWall stickers={trivia(wallRows)} />
    </main>
  );
}
