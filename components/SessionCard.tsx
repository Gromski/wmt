import Link from "next/link";

import { ContributorChip } from "@/components/ContributorChip";
import { SleeveCanvas } from "@/components/sleeve/SleeveCanvas";
import { formatDuration } from "@/lib/duration";
import type { LinerLine } from "@/lib/release";
import type { SleeveSession } from "@/lib/sleeve-layout";

export interface SessionCardContributor {
  initials: string;
  name: string;
}

export interface SessionCardPayload {
  sessionNumber: number;
  theme: string;
  date: number | null;
  contributors: SessionCardContributor[];
  artistNames: string[];
  totalDurationMs: number;
  hasUnknownLength: boolean;
  sleeve: SleeveSession;
  /** What the first-open gatefold prints inside the sleeve (the deck's liner notes). */
  liner: SessionLiner;
}

/** The props LinerNotes needs besides the catalogue number. */
export interface SessionLiner {
  description: string | null;
  lines: LinerLine[];
  dateLong: string | null;
  /** The year colour that stays legible on paper. */
  yearText: string;
}

// lengthLabel — pre-summed total -> formatted label with the "at least" "+"
// suffix when one or more tracks in the session have unknown length.
export function lengthLabel(
  totalDurationMs: number,
  hasUnknownLength: boolean,
): string {
  return formatDuration(totalDurationMs) + (hasUnknownLength ? "+" : "");
}

/** The shelf tile: a lazily painted sleeve with its catalogue line under it. */
export function SessionCard({ session }: { session: SessionCardPayload }) {
  const { sleeve } = session;
  const sleeveTitle = sleeve.title.replace("\n", " ");

  return (
    <Link
      href={`/sessions/${session.sessionNumber}`}
      className="group flex flex-col gap-2"
    >
      <div className="transition-transform group-hover:-translate-y-[3px] group-hover:-rotate-[1.5deg] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:rotate-0">
        <SleeveCanvas
          session={sleeve}
          size="100%"
          lazy
          className="shadow-chip"
        />
      </div>
      <p className="mt-1 font-mono text-[12px] tabular-nums">
        {sleeve.catalogue} · {sleeve.dateLabel}
      </p>
      <h2 className="font-black text-[16px] leading-tight">{sleeveTitle}</h2>
      <p
        className="line-clamp-2 font-serif text-[14px] text-muted-foreground italic"
        title={session.theme}
      >
        {session.theme}
      </p>
      <p className="font-mono text-[12px] text-muted-foreground">
        {lengthLabel(session.totalDurationMs, session.hasUnknownLength)}
      </p>
      {session.contributors.length > 0 && (
        <div className="flex items-center gap-1">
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
    </Link>
  );
}
