import { and, asc, eq, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AppleLinkOverridesCard } from "@/components/AppleLinkOverridesCard";
import {
  AttributionErrorCard,
  type ContributorOption,
} from "@/components/AttributionErrorCard";
import { DashboardSignOut } from "@/components/DashboardSignOut";
import { ImportTriggerCard } from "@/components/ImportTriggerCard";
import { SessionDateTable } from "@/components/SessionDateTable";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import * as schema from "@/db/schema";
import { appleSongUrl } from "@/lib/apple-catalog-match";
import { classifyOverrides } from "@/lib/apple-link-overrides";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getInitials } from "@/lib/utils";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  // Defence in depth — proxy.ts already gates this, but session may rarely be transient
  if (!session) redirect("/sign-in");

  const isAdmin = session.user.role === "admin";
  const initials = getInitials(session.user.name);

  // Fetch session rows for admin only — skip DB hit for member dashboards
  const rows = isAdmin
    ? await db
        .select({
          id: schema.sessions.id,
          sessionNumber: schema.sessions.sessionNumber,
          theme: schema.sessions.theme,
          date: schema.sessions.date,
          attributionParsed: schema.sessions.attributionParsed,
        })
        .from(schema.sessions)
        .orderBy(asc(schema.sessions.sessionNumber))
    : [];

  // Drizzle returns Date | null for timestamp_ms columns; convert to number | null for props
  const dateRows = rows.map((r) => ({
    id: r.id,
    sessionNumber: r.sessionNumber,
    theme: r.theme,
    date: r.date instanceof Date ? r.date.getTime() : r.date,
  }));

  const attributionErrors = rows
    .filter((r) => !r.attributionParsed)
    .map((r) => ({ id: r.id, sessionNumber: r.sessionNumber, theme: r.theme }));

  const contributorList: ContributorOption[] = isAdmin
    ? await db
        .select({
          initials: schema.contributors.initials,
          name: schema.contributors.name,
        })
        .from(schema.contributors)
    : [];

  // Manual Apple Music links (quick 261207-lcc) — admin only. YouTube-only
  // picks (youtube_url set) are not on Apple Music and are excluded.
  const missingLinks = isAdmin
    ? await db
        .select({
          trackId: schema.tracks.id,
          sessionNumber: schema.sessions.sessionNumber,
          title: schema.tracks.title,
          artistName: schema.tracks.artistName,
        })
        .from(schema.tracks)
        .innerJoin(
          schema.sessionTracks,
          eq(schema.sessionTracks.trackId, schema.tracks.id),
        )
        .innerJoin(
          schema.sessions,
          eq(schema.sessions.id, schema.sessionTracks.sessionId),
        )
        .where(
          and(isNull(schema.tracks.appleId), isNull(schema.tracks.youtubeUrl)),
        )
        .orderBy(
          asc(schema.sessions.sessionNumber),
          asc(schema.sessionTracks.position),
        )
    : [];

  const overrideRows = isAdmin
    ? await db
        .select()
        .from(schema.appleLinkOverrides)
        .orderBy(
          asc(schema.appleLinkOverrides.sessionNumber),
          asc(schema.appleLinkOverrides.title),
        )
    : [];

  const overrideStatuses =
    overrideRows.length > 0
      ? classifyOverrides(
          overrideRows,
          await db
            .select({
              sessionNumber: schema.sessions.sessionNumber,
              title: schema.tracks.title,
              artistName: schema.tracks.artistName,
              appleId: schema.tracks.appleId,
            })
            .from(schema.tracks)
            .innerJoin(
              schema.sessionTracks,
              eq(schema.sessionTracks.trackId, schema.tracks.id),
            )
            .innerJoin(
              schema.sessions,
              eq(schema.sessions.id, schema.sessionTracks.sessionId),
            )
            .where(isNull(schema.tracks.youtubeUrl)),
        )
      : new Map();

  const overrideProps = overrideRows.map((o) => ({
    id: o.id,
    sessionNumber: o.sessionNumber,
    title: o.title,
    artistName: o.artistName,
    appleId: o.appleId,
    url: appleSongUrl(o.appleId),
    status: overrideStatuses.get(o.id) ?? ("no-matching-track" as const),
  }));

  return (
    <main className="mx-auto max-w-[640px] px-6 pt-12">
      <h1 className="text-[28px] font-black uppercase leading-tight tracking-[-0.02em]">
        Warwick Massive Tunage
      </h1>

      <div className="mt-6 flex items-center gap-3">
        <Avatar className="h-10 w-10">
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div>
          <p className="text-sm">
            Signed in as{" "}
            <span className="font-medium">{session.user.name}</span>
          </p>
          {isAdmin && (
            <Badge variant="default" className="mt-1">
              Admin
            </Badge>
          )}
        </div>
      </div>

      <Separator className="my-8" />

      {isAdmin && (
        <>
          <section className="mt-8">
            <ImportTriggerCard />
          </section>
          {(missingLinks.length > 0 || overrideProps.length > 0) && (
            <>
              <Separator className="my-8" />
              <section>
                <AppleLinkOverridesCard
                  missing={missingLinks}
                  overrides={overrideProps}
                />
              </section>
            </>
          )}
          {attributionErrors.length > 0 && (
            <>
              <Separator className="my-8" />
              <section>
                <AttributionErrorCard
                  errors={attributionErrors}
                  contributors={contributorList}
                />
              </section>
            </>
          )}
          <Separator className="my-8" />
          <section>
            <SessionDateTable rows={dateRows} />
          </section>
        </>
      )}

      <div className="mt-8">
        <DashboardSignOut />
      </div>
    </main>
  );
}
