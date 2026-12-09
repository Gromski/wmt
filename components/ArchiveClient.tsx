"use client";

import {
  ArrowUpDown,
  CalendarClock,
  Disc3,
  LayoutGrid,
  Rows3,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { ContributorChip } from "@/components/ContributorChip";
import { CrateView } from "@/components/crate/CrateView";
import { lengthLabel, type SessionCardPayload } from "@/components/SessionCard";
import { SessionTimeline } from "@/components/SessionTimeline";
import { ShelfView } from "@/components/shelf/ShelfView";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TooltipProvider } from "@/components/ui/tooltip";
import { authClient } from "@/lib/auth-client";

const FALLBACK_NOTICE =
  "The 3D crates couldn't start on this device, so here's the shelf instead.";

type View = "crate" | "grid" | "table" | "timeline";
type SortKey = "sessionNumber" | "theme" | "date";
type SortDirection = "asc" | "desc";

const VIEW_OPTIONS: { value: View; label: string; icon: typeof LayoutGrid }[] =
  [
    { value: "crate", label: "Crate", icon: Disc3 },
    { value: "grid", label: "Grid", icon: LayoutGrid },
    { value: "table", label: "Table", icon: Rows3 },
    { value: "timeline", label: "Timeline", icon: CalendarClock },
  ];

function isView(value: string | null): value is View {
  return (
    value === "crate" ||
    value === "grid" ||
    value === "table" ||
    value === "timeline"
  );
}

/** A 44px column-sort button; the active sort is marked in ink, not colour. */
function SortButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-11 items-center gap-1 text-foreground uppercase ${
        active ? "underline decoration-2 underline-offset-4" : ""
      }`}
    >
      {label}
      <ArrowUpDown
        className={`h-3.5 w-3.5 ${active ? "text-foreground" : "text-muted-foreground"}`}
      />
    </button>
  );
}

/**
 * Client island for the /sessions archive. Extends the Plan 02 grid-only
 * island with a grid/table/timeline view toggle (URL-persisted via ?view=)
 * and client-side search across theme, contributor name, and artist name
 * (D-14 — no API route).
 */
export function ArchiveClient({
  sessions,
}: {
  sessions: SessionCardPayload[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawView = searchParams.get("view");
  const chosenView: View = isView(rawView) ? rawView : "crate";

  const { data: authSession } = authClient.useSession();

  // The query lives in local state for responsive typing and is mirrored to
  // ?q= so a search can be shared and survives a refresh. It is only compared
  // against strings and rendered as escaped text (T-05-14).
  const [query, setQueryState] = useState(() => searchParams.get("q") ?? "");
  const [fallbackNotice, setFallbackNotice] = useState(false);
  // A search shows its matches on the flat shelf; clearing it restores the crate
  // (the chosen view in ?view= is left alone, so there is nothing to remember).
  const view: View =
    chosenView === "crate" && query.trim() !== "" ? "grid" : chosenView;
  const [sortKey, setSortKey] = useState<SortKey>("sessionNumber");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  function setQuery(next: string) {
    setQueryState(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next.trim() === "") params.delete("q");
    else params.set("q", next);
    const qs = params.toString();
    router.replace(qs ? `/sessions?${qs}` : "/sessions", { scroll: false });
  }

  function setView(v: View) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", v);
    router.replace(`/sessions?${params.toString()}`, { scroll: false });
  }

  // WebGL missing, context lost or the three.js chunk failed (D-14): the shelf
  // takes over automatically, with a notice above it.
  function fallBackToGrid() {
    setFallbackNotice(true);
    setView("grid");
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      if (s.theme.toLowerCase().includes(q)) return true;
      if (s.sleeve.title.replace("\n", " ").toLowerCase().includes(q))
        return true;
      if (s.contributors.some((c) => c.name.toLowerCase().includes(q)))
        return true;
      if (s.artistNames.some((a) => a.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [sessions, query]);

  // The crate's identity is its session set: a changed set remounts it on a
  // fresh <canvas> (the old scene force-loses its WebGL context on dispose, so a
  // rebuild on the same canvas would fail into the grid fallback, WR-05).
  const crateKey = useMemo(
    () =>
      filtered
        .map((s) => s.sessionNumber)
        .sort((a, b) => a - b)
        .join(","),
    [filtered],
  );

  const sortedForTable = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "sessionNumber") {
        cmp = a.sessionNumber - b.sessionNumber;
      } else if (sortKey === "theme") {
        cmp = a.theme.localeCompare(b.theme);
      } else {
        const aDate = a.date ?? -Infinity;
        const bDate = b.date ?? -Infinity;
        cmp = aDate - bDate;
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortKey, sortDirection]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("desc");
    }
  }

  if (sessions.length === 0) {
    return (
      <div className="mt-12 border-2 border-foreground bg-card p-8 text-center shadow-panel">
        <h2 className="font-black text-[20px] uppercase leading-tight">
          The crates are empty
        </h2>
        <p className="mx-auto mt-2 max-w-[48ch] text-sm text-muted-foreground">
          {authSession?.user
            ? "Nothing has been imported yet. An admin can sync from Apple Music on the dashboard."
            : "Nothing has been imported yet. Check back after the next session."}
        </p>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:min-w-[280px] sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by theme, person, or artist"
            aria-label="Search by theme, person, or artist"
            className="pl-9"
          />
        </div>
        <ToggleGroup
          type="single"
          aria-label="View"
          value={view}
          onValueChange={(next) => {
            // Radix reports "" when the pressed item is pressed again: keep the view.
            if (!isView(next)) return;
            setFallbackNotice(false);
            setView(next);
          }}
          className="self-start sm:self-auto"
        >
          {VIEW_OPTIONS.map((option) => {
            const Icon = option.icon;
            return (
              <ToggleGroupItem key={option.value} value={option.value}>
                <Icon className="hidden sm:block" />
                {option.label}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-12 border-2 border-foreground bg-card p-8 text-center shadow-panel">
          <h2 className="font-black text-[20px] uppercase leading-tight">
            No records match
          </h2>
          <p className="mx-auto mt-2 max-w-[48ch] text-sm text-muted-foreground">
            Nothing in the racks matches &ldquo;{query}&rdquo;. Try a theme, a
            person, or an artist.
          </p>
          <Button
            type="button"
            variant="ghost"
            className="mt-4"
            onClick={() => setQuery("")}
          >
            Clear search
          </Button>
        </div>
      ) : view === "crate" ? (
        <CrateView
          key={crateKey}
          sessions={filtered}
          onFallback={fallBackToGrid}
        />
      ) : view === "grid" ? (
        <>
          {fallbackNotice && (
            <p
              role="status"
              className="mt-8 border-2 border-foreground bg-card px-4 py-3 text-sm shadow-chip"
            >
              {FALLBACK_NOTICE}
            </p>
          )}
          <ShelfView sessions={filtered} />
        </>
      ) : view === "timeline" ? (
        <SessionTimeline sessions={filtered} />
      ) : (
        <div className="mt-8 border-2 border-foreground bg-card shadow-panel">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[84px]">
                  <SortButton
                    label="No"
                    active={sortKey === "sessionNumber"}
                    onClick={() => toggleSort("sessionNumber")}
                  />
                </TableHead>
                <TableHead>
                  <SortButton
                    label="Theme"
                    active={sortKey === "theme"}
                    onClick={() => toggleSort("theme")}
                  />
                </TableHead>
                <TableHead className="w-[150px]">
                  <SortButton
                    label="Date"
                    active={sortKey === "date"}
                    onClick={() => toggleSort("date")}
                  />
                </TableHead>
                <TableHead>Contributors</TableHead>
                <TableHead className="w-[90px]">Length</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedForTable.map((session) => {
                const href = `/sessions/${session.sessionNumber}`;
                const sleeveTitle = session.sleeve.title.replace("\n", " ");
                return (
                  <TableRow key={session.sessionNumber} className="group">
                    <TableCell className="font-mono text-[12px]">
                      <Link
                        href={href}
                        className="block whitespace-nowrap py-2"
                      >
                        {session.sleeve.catalogue}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-[28rem]">
                      <Link href={href} className="block py-1">
                        <span className="block truncate font-black text-[14px]">
                          {sleeveTitle}
                        </span>
                        <span
                          className="block truncate font-serif text-[13px] text-muted-foreground italic"
                          title={session.theme}
                        >
                          {session.theme}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-[12px]">
                      <Link href={href} className="block py-2">
                        {session.sleeve.dateLabel}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={href}
                        className="flex items-center gap-1 py-2"
                      >
                        {session.contributors.map((c) => (
                          <ContributorChip
                            key={c.initials}
                            initials={c.initials}
                            name={c.name}
                            size={20}
                          />
                        ))}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-muted-foreground tabular-nums">
                      <Link href={href} className="block py-2">
                        {lengthLabel(
                          session.totalDurationMs,
                          session.hasUnknownLength,
                        )}
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </TooltipProvider>
  );
}
