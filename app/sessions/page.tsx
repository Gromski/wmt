import { desc, eq } from "drizzle-orm";
import { Suspense } from "react";

import { ArchiveClient } from "@/components/ArchiveClient";
import { Masthead } from "@/components/Masthead";
import type { SessionCardPayload } from "@/components/SessionCard";
import { ShelfView } from "@/components/shelf/ShelfView";
import * as schema from "@/db/schema";
import { longDate } from "@/lib/crate-labels";
import { db } from "@/lib/db";
import { sumDurations } from "@/lib/duration";
import { linerNoteLines } from "@/lib/release";
import { buildSleeveSession, type SleeveInput } from "@/lib/sleeve-layout";
import { buildStrapline } from "@/lib/strapline";
import { yearTextColor } from "@/lib/year-colors";

// Public RSC — no auth gate (D-01). Loads all sessions plus a per-session
// contributor chip list (two-query merge per PATTERNS.md to avoid a large
// session x track x contributor cross-product).
export default async function SessionsPage() {
  const sessionRows = await db
    .select({
      sessionNumber: schema.sessions.sessionNumber,
      theme: schema.sessions.theme,
      date: schema.sessions.date,
      description: schema.sessions.description,
    })
    .from(schema.sessions)
    .orderBy(desc(schema.sessions.sessionNumber));

  const contributorRows = await db
    .select({
      sessionNumber: schema.sessions.sessionNumber,
      position: schema.sessionTracks.position,
      initials: schema.contributors.initials,
      name: schema.contributors.name,
      title: schema.tracks.title,
      artistName: schema.tracks.artistName,
      artworkUrl: schema.tracks.artworkUrl,
      youtubeUrl: schema.tracks.youtubeUrl,
      durationMs: schema.tracks.durationMs,
    })
    .from(schema.sessionTracks)
    .innerJoin(
      schema.sessions,
      eq(schema.sessionTracks.sessionId, schema.sessions.id),
    )
    .leftJoin(
      schema.contributors,
      eq(schema.sessionTracks.attributedContributorId, schema.contributors.id),
    )
    .leftJoin(
      schema.tracks,
      eq(schema.tracks.id, schema.sessionTracks.trackId),
    );

  const contributorsBySession = new Map<
    number,
    { initials: string; name: string; position: number }[]
  >();
  const artistsBySession = new Map<number, Set<string>>();
  const durationsBySession = new Map<number, (number | null)[]>();
  const sleeveTracksBySession = new Map<number, SleeveInput["tracks"]>();
  // Per-track facts for the gatefold's liner notes, sorted by position later.
  const linerTracksBySession = new Map<
    number,
    {
      position: number;
      initials: string | null;
      pickerName: string | null;
      artistName: string;
      durationMs: number | null;
    }[]
  >();
  for (const row of contributorRows) {
    if (row.initials && row.name) {
      const existing = contributorsBySession.get(row.sessionNumber) ?? [];
      if (!existing.some((c) => c.initials === row.initials)) {
        existing.push({
          initials: row.initials,
          name: row.name,
          position: row.position,
        });
      }
      contributorsBySession.set(row.sessionNumber, existing);
    }
    if (row.artistName) {
      const existing = artistsBySession.get(row.sessionNumber) ?? new Set();
      existing.add(row.artistName);
      artistsBySession.set(row.sessionNumber, existing);
    }
    const durations = durationsBySession.get(row.sessionNumber) ?? [];
    durations.push(row.durationMs);
    durationsBySession.set(row.sessionNumber, durations);

    const sleeveTracks = sleeveTracksBySession.get(row.sessionNumber) ?? [];
    sleeveTracks.push({
      position: row.position,
      title: row.title ?? "",
      artistName: row.artistName ?? "",
      initials: row.initials,
      artworkUrl: row.artworkUrl,
      youtubeUrl: row.youtubeUrl,
    });
    sleeveTracksBySession.set(row.sessionNumber, sleeveTracks);

    const linerTracks = linerTracksBySession.get(row.sessionNumber) ?? [];
    linerTracks.push({
      position: row.position,
      initials: row.initials,
      pickerName: row.name,
      artistName: row.artistName ?? "",
      durationMs: row.durationMs,
    });
    linerTracksBySession.set(row.sessionNumber, linerTracks);
  }

  const sessions: SessionCardPayload[] = sessionRows.map((r) => {
    const { totalMs, unknownCount } = sumDurations(
      durationsBySession.get(r.sessionNumber) ?? [],
    );
    const date = r.date instanceof Date ? r.date.getTime() : r.date;
    const sleeve = buildSleeveSession({
      sessionNumber: r.sessionNumber,
      theme: r.theme,
      dateMs: date ?? null,
      tracks: sleeveTracksBySession.get(r.sessionNumber) ?? [],
    });
    // Pickers in order of first appearance in the running order, as the deck does.
    const linerTracks = (linerTracksBySession.get(r.sessionNumber) ?? []).sort(
      (a, b) => a.position - b.position,
    );
    const pickOrder: string[] = [];
    for (const t of linerTracks) {
      if (t.initials && !pickOrder.includes(t.initials)) {
        pickOrder.push(t.initials);
      }
    }
    return {
      sessionNumber: r.sessionNumber,
      theme: r.theme,
      date,
      contributors: (contributorsBySession.get(r.sessionNumber) ?? [])
        .sort((a, b) => a.position - b.position)
        .map((c) => ({ initials: c.initials, name: c.name })),
      artistNames: Array.from(artistsBySession.get(r.sessionNumber) ?? []),
      totalDurationMs: totalMs,
      hasUnknownLength: unknownCount > 0,
      sleeve,
      liner: {
        description: r.description,
        lines: linerNoteLines(linerTracks, pickOrder),
        dateLong: longDate(date ?? null),
        yearText: yearTextColor(sleeve.year),
      },
    };
  });

  const strapline = buildStrapline(
    sessions.map((s) => ({
      sessionNumber: s.sessionNumber,
      year: s.sleeve.year,
    })),
  );

  return (
    <main className="@container mx-auto max-w-[1120px] px-6 pt-12">
      <Masthead title="Warwick Massive Tunage" strapline={strapline} />
      {/* ArchiveClient reads the search params, so the prerendered HTML is this
          fallback: the shelf as plain links, usable before JavaScript runs. */}
      <Suspense fallback={<ShelfView sessions={sessions} />}>
        <ArchiveClient sessions={sessions} />
      </Suspense>
    </main>
  );
}
