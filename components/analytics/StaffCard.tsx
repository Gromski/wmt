import { TasteRadar } from "@/components/analytics/TasteRadar";
import type { Family } from "@/lib/genre-families";
import { firstName } from "@/lib/utils";

// Staff card (SC-6): one printed panel per person in their colour. The
// `.p-XX` scope supplies --c / --on, so every colour below reads from it and
// the card re-themes with day/night.
export function StaffCard({
  initials,
  name,
  shares,
  average,
  max,
  picks,
  artists,
  oldest,
  newest,
}: {
  initials: string;
  name: string;
  shares: Record<Family, number>;
  average: Record<Family, number>;
  max: number;
  picks: number;
  artists: number;
  oldest: number | null;
  newest: number | null;
}) {
  const span =
    oldest !== null && newest !== null ? `${oldest}–${newest}` : null;

  return (
    <article
      className={`p-${initials} relative border-2 border-foreground bg-card shadow-panel`}
      data-person={initials}
    >
      <header className="border-b-2 border-foreground bg-[var(--c)] px-4 pt-3 pb-2.5 text-[var(--on)]">
        <p className="font-condensed text-xs font-bold uppercase tracking-wide">
          STAFF PICK · {name.toUpperCase()}
        </p>
        <h2 className="font-heading text-2xl font-black leading-tight">
          {firstName(name)} recommends
        </h2>
      </header>
      <div className="flex flex-col gap-4 p-4">
        <div>
          <p className="mb-1 font-condensed text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Taste shape
          </p>
          <TasteRadar
            initials={initials}
            shares={shares}
            average={average}
            max={max}
          />
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          {picks} picks · {artists} artists{span ? ` · ${span}` : ""}
        </p>
      </div>
    </article>
  );
}
