import {
  ARTWORK_SIZES,
  artworkUrl,
  isAppleArtworkTemplate,
} from "@/lib/artwork";
import type { TrendLine, YearColumn } from "@/lib/shelf-stats";
import { yearColors } from "@/lib/year-colors";

// Year shelf (SC-6): one column per year that has sessions, a divider tab in
// the year's colour, and a slot per person who picked that year (spine in the
// person's colour via the `.p-XX` scope, top genre family in italic, picks and
// average release year, a few tiny covers). Under it, one trend line per
// person. Server component: everything arrives pre-computed from
// lib/shelf-stats.ts (T-05-32: text renders as React-escaped text; covers only
// through artworkUrl() on allow-listed Apple templates).
//
// The row scrolls horizontally inside a focusable region so a phone can reach
// every year with a keyboard or a swipe; the columns keep a minimum width
// instead of shrinking, so the container (not the page) overflows.

export type YearTrend = {
  initials: string;
  firstName: string;
  trend: TrendLine;
};

const yy = (year: number) => `'${String(year).slice(-2)}`;

function Covers({ covers }: { covers: YearColumn["slots"][number]["covers"] }) {
  const usable = covers.filter((c) => isAppleArtworkTemplate(c.artworkUrl));
  if (usable.length === 0) return null;
  return (
    <ul className="mt-2 flex gap-1">
      {usable.map((cover) => (
        <li
          key={cover.artworkUrl}
          title={`${cover.title} — ${cover.artistName}`}
          className="size-7 border border-foreground bg-[var(--c)]"
        >
          {/* biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it */}
          <img
            src={artworkUrl(cover.artworkUrl, ARTWORK_SIZES.row)}
            alt=""
            width={28}
            height={28}
            loading="lazy"
            className="size-full object-cover"
          />
        </li>
      ))}
    </ul>
  );
}

export function YearShelf({
  columns,
  trends,
}: {
  columns: YearColumn[];
  trends: YearTrend[];
}) {
  if (columns.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-black uppercase">
        The year shelf
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Top genre family each year, average release year, and a few of the picks
      </p>

      <section
        aria-label="Year shelf"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be keyboard focusable so the off-screen years are reachable (UI-SPEC year shelf overflow)
        tabIndex={0}
        className="mt-4 flex gap-3 overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {columns.map((column) => {
          const colors = yearColors(column.year);
          return (
            <div
              key={column.year}
              className="flex min-w-[176px] flex-1 flex-col gap-2 border-2 border-foreground bg-card pb-2"
            >
              <div
                className="border-b-2 border-foreground px-3 py-1.5 font-display text-lg font-black"
                style={{ background: colors.bg, color: colors.fg }}
              >
                {column.year}
              </div>
              {column.slots.map((slot) => (
                <div
                  key={slot.initials}
                  data-person={slot.initials}
                  className={`p-${slot.initials} mx-2 border-l-[5px] border-[var(--c)] py-1 pl-2`}
                >
                  <p className="font-heading text-sm font-bold">
                    {slot.initials} · {slot.name.split(/\s+/)[0]}
                  </p>
                  {slot.topFamily ? (
                    <p className="font-serif text-sm italic">
                      {slot.topFamily}
                    </p>
                  ) : null}
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {slot.picks} {slot.picks === 1 ? "pick" : "picks"}
                    {slot.avgReleaseYear !== null
                      ? ` · avg ${yy(slot.avgReleaseYear)}`
                      : ""}
                  </p>
                  <Covers covers={slot.covers} />
                </div>
              ))}
            </div>
          );
        })}
      </section>

      {trends.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-3 @min-[640px]:grid-cols-2 @min-[980px]:grid-cols-4">
          {trends.map(({ initials, firstName, trend }) => (
            <div
              key={initials}
              data-person={initials}
              className={`p-${initials} border-t-[5px] border-[var(--c)] bg-card px-3 py-2`}
            >
              <p className="font-heading text-sm font-bold">
                {firstName} is {trend.kind}: {yy(trend.a)} → {yy(trend.b)}
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                average release year, {trend.fromYear} to {trend.toYear}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
