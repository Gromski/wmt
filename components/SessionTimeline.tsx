import Link from "next/link";

import { ContributorChip } from "@/components/ContributorChip";
import type { SessionCardPayload } from "@/components/SessionCard";
import { SleeveCanvas } from "@/components/sleeve/SleeveCanvas";
import { yearColors } from "@/lib/year-colors";

/**
 * Presentational chronological rail in the shop style. Receives
 * already-filtered sessions from ArchiveClient and sorts them for display:
 * dated sessions newest-first, then undated sessions after them ordered by
 * sessionNumber descending (D-12 — undated sessions are never hidden). Each
 * year opens with a divider tab in that year's colours. No client state of
 * its own.
 */
export function SessionTimeline({
  sessions,
}: {
  sessions: SessionCardPayload[];
}) {
  const dated = sessions
    .filter((s) => s.date !== null)
    .sort((a, b) => (b.date as number) - (a.date as number));
  const undated = sessions
    .filter((s) => s.date === null)
    .sort((a, b) => b.sessionNumber - a.sessionNumber);
  const ordered = [...dated, ...undated];

  let lastYear: number | null = null;

  return (
    <ul className="mt-8 border-foreground border-l-2 pl-6">
      {ordered.map((session) => {
        const { sleeve } = session;
        // The sleeve's year is the UTC year the divider and crate also use.
        const year = session.date ? sleeve.year : null;
        const showYearSeparator = year !== null && year !== lastYear;
        if (year !== null) lastYear = year;
        const tab = year !== null ? yearColors(year) : null;

        return (
          <li
            key={session.sessionNumber}
            className="group relative pb-6 last:pb-0"
          >
            {showYearSeparator && year !== null && tab && (
              <div className="mb-4 -ml-6">
                <span
                  className="inline-block border-2 border-foreground px-3 py-1 font-black text-[16px] leading-none"
                  style={{ backgroundColor: tab.bg, color: tab.fg }}
                >
                  {year}
                </span>
              </div>
            )}
            <span
              className="absolute -left-[25px] flex h-11 w-11 -translate-x-1/2 items-center justify-center"
              style={{ top: showYearSeparator ? "4.125rem" : "1.375rem" }}
              aria-hidden="true"
            >
              <span className="h-2.5 w-2.5 bg-foreground" />
            </span>
            <Link
              href={`/sessions/${session.sessionNumber}`}
              className="flex items-center gap-4 border-2 border-foreground bg-card p-3 shadow-chip transition-colors group-hover:bg-muted"
            >
              <SleeveCanvas
                session={sleeve}
                size={64}
                lazy
                className="shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[12px] tabular-nums">
                  {sleeve.catalogue} · {sleeve.dateLabel}
                </p>
                <h3 className="font-black text-[16px] leading-tight">
                  {sleeve.title.replace("\n", " ")}
                </h3>
                <p
                  className="truncate font-serif text-[14px] text-muted-foreground italic"
                  title={session.theme}
                >
                  {session.theme}
                </p>
                {session.contributors.length > 0 && (
                  <div className="mt-2 flex items-center gap-1">
                    {session.contributors.map((c) => (
                      <ContributorChip
                        key={c.initials}
                        initials={c.initials}
                        name={c.name}
                        size={24}
                      />
                    ))}
                  </div>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
