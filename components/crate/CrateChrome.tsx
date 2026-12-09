"use client";

import Link from "next/link";

import type { CrateSceneState } from "@/components/crate/crate-scene";
import { printInk } from "@/lib/contributor-colors";
import {
  announceDivider,
  announceRecord,
  catalogueRange,
  flatTitle,
  sessionsLabel,
} from "@/lib/crate-labels";
import type { Crate } from "@/lib/crates";
import type { SleeveSession } from "@/lib/sleeve-layout";
import { yearColors } from "@/lib/year-colors";

export type CrateSessionInfo = { sleeve: SleeveSession; date: number | null };

const CHIP =
  "inline-flex h-11 min-w-11 shrink-0 items-center justify-center border-[1.5px] border-foreground px-3 font-black text-sm leading-none transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40";

/**
 * Everything around the canvas that makes the 3D crate usable without a
 * pointer or a screen: the skip link, arrow buttons, year chips, Latest, the
 * info card and the polite live region (UI-SPEC "Controls", "Info card",
 * "Accessibility"). All text is React-escaped (T-05-27); the chips drive the
 * scene only through the callbacks CrateView binds to the scene handle.
 */
export function CrateChrome({
  crates,
  sessions,
  state,
  onPrevCrate,
  onNextCrate,
  onJumpYear,
  onLatest,
}: {
  crates: Crate[];
  sessions: Map<number, CrateSessionInfo>;
  state: CrateSceneState;
  onPrevCrate: () => void;
  onNextCrate: () => void;
  onJumpYear: (year: number) => void;
  onLatest: () => void;
}) {
  const crate = crates[state.crate];
  const item = crate?.items[state.item];
  const info =
    item?.kind === "record" ? sessions.get(item.sessionNumber) : null;

  let announcement = "";
  if (item?.kind === "divider") {
    announcement = announceDivider(item);
  } else if (item && info) {
    announcement = announceRecord({
      sessionNumber: item.sessionNumber,
      title: info.sleeve.title,
      dateMs: info.date,
      pulled: state.pulled,
    });
  }

  return (
    <>
      <Link
        href="/sessions?view=grid"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-30 focus:border-2 focus:border-foreground focus:bg-card focus:px-3 focus:py-2 focus:font-black focus:text-sm focus:shadow-chip"
      >
        Skip to the shelf view
      </Link>

      <nav
        aria-label="Crate navigation"
        className="absolute top-3 right-3 left-3 z-10 -m-1 p-1 flex items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible"
      >
        <span className="flex shrink-0 gap-1">
          <button
            type="button"
            className={`${CHIP} bg-card`}
            aria-label="Previous crate"
            disabled={state.crate <= 0}
            onClick={onPrevCrate}
          >
            ←
          </button>
          <button
            type="button"
            className={`${CHIP} bg-card`}
            aria-label="Next crate"
            disabled={state.crate >= crates.length - 1}
            onClick={onNextCrate}
          >
            →
          </button>
        </span>
        {crates.map((c) => (
          <fieldset
            key={c.index}
            aria-label={`Crate ${c.label}`}
            className={`m-0 flex min-w-0 shrink-0 gap-1 border-0 p-0 ${c.index === state.crate ? "" : "opacity-70"}`}
          >
            {c.years.map((year) => {
              const colors = yearColors(year);
              return (
                <button
                  key={year}
                  type="button"
                  className={`${CHIP} font-display`}
                  style={{ background: colors.bg, color: colors.fg }}
                  aria-current={item?.year === year ? "true" : undefined}
                  onClick={() => onJumpYear(year)}
                >
                  {year}
                </button>
              );
            })}
          </fieldset>
        ))}
        <button
          type="button"
          className={`${CHIP} bg-card`}
          aria-label="Back to latest"
          onClick={onLatest}
        >
          Latest
        </button>
      </nav>

      {/* The card steps aside while a record is pulled so it never covers the
          lifted sleeve or the crates; the tracklist panel carries the record
          meanwhile (G-05-9). */}
      <div
        aria-hidden={state.pulled}
        inert={state.pulled}
        className={`absolute bottom-3 left-3 z-10 max-h-[45%] w-[min(340px,calc(100%-1.5rem))] overflow-y-auto border-2 border-foreground bg-card p-3 shadow-chip transition-opacity duration-[240ms] ease-out motion-reduce:transition-none sm:p-4 sm:shadow-panel ${state.pulled ? "pointer-events-none opacity-0" : ""}`}
      >
        {item?.kind === "divider" ? (
          <>
            <p className="font-mono text-xs text-muted-foreground">
              Crate {crate.label}
            </p>
            <p className="font-black text-3xl leading-none">{item.year}</p>
            <p className="mt-1 break-words font-bold text-sm">
              {sessionsLabel(item.count)}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {catalogueRange(item.first, item.last)}
            </p>
          </>
        ) : item && info ? (
          <>
            <p className="font-mono text-xs text-muted-foreground">
              {info.sleeve.catalogue} · {info.sleeve.dateLabel}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {recordPosition(crate, state.item)}
            </p>
            <p className="mt-1 break-words font-black text-base leading-tight">
              {flatTitle(info.sleeve.title)}
            </p>
            <ul className="mt-2 flex flex-wrap gap-1" aria-label="Pick order">
              {info.sleeve.pickOrder.map((initials, i) => {
                const ink = printInk(initials);
                return (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: the pick order is a fixed list and may repeat a picker
                    key={`${initials}-${i}`}
                    className="grid size-6 place-items-center border border-foreground font-black text-[10px]"
                    style={{ background: ink.ink, color: ink.on }}
                  >
                    {initials}
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </>
  );
}

/** "3 of 11 in this crate", counting records only (dividers are not records). */
function recordPosition(crate: Crate, itemIndex: number): string {
  let before = 0;
  let total = 0;
  crate.items.forEach((it, i) => {
    if (it.kind !== "record") return;
    total += 1;
    if (i <= itemIndex) before += 1;
  });
  return `${before} of ${total} in this crate`;
}
