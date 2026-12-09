"use client";

import { Button } from "@/components/ui/button";
import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import { printInk } from "@/lib/contributor-colors";
import { positionLabel, type SleeveSession } from "@/lib/sleeve-layout";

/**
 * The pulled-up record's tracklist (UI-SPEC "Tracklist panel"): a printed panel
 * that slides in from the right, scrolls on its own and opens the session. It
 * reads `session.sleeve.tracks`, the one track array per session, so every
 * pick (bonus picks beyond 16 included) is listed and the page payload is
 * unchanged. Opening is the parent's job: it flies the disc onto the deck. All
 * text is rendered as React text; cover URLs come only from artworkUrl() on
 * templates that buildSleeveSession (lib/sleeve-layout.ts) has already checked
 * against the mzstatic allow-list (T-05-27, T-05-40).
 */
export function TracklistPanel({
  session,
  open,
  onOpen,
  onPutBack,
}: {
  session: SleeveSession | null;
  open: boolean;
  /** Open the record on the deck (CrateView runs the crate-to-deck flight). */
  onOpen: (sessionNumber: number) => void;
  onPutBack: () => void;
}) {
  return (
    <aside
      aria-label={session ? `Tracklist for ${session.catalogue}` : "Tracklist"}
      aria-hidden={!open}
      inert={!open}
      onKeyDown={(e) => {
        if (e.key === "Escape") onPutBack();
      }}
      className={`absolute top-0 right-0 bottom-0 z-10 flex w-[min(380px,88%)] flex-col border-l-2 border-foreground bg-card transition-transform duration-[240ms] ease-out motion-reduce:transition-none ${open ? "translate-x-0" : "translate-x-[120%]"}`}
    >
      {session && (
        <>
          <div className="flex shrink-0 flex-col gap-2 border-foreground border-b-2 p-4">
            <p className="font-mono text-xs text-muted-foreground">
              {session.catalogue} · {session.dateLabel} · {session.trackCount}{" "}
              tracks
            </p>
            <h2 className="break-words font-black text-xl leading-tight">
              {session.title.replace(/\n/g, " ")}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                className="text-base font-black"
                onClick={() => onOpen(session.sessionNumber)}
              >
                Open this record
              </Button>
              <Button type="button" variant="ghost" onClick={onPutBack}>
                Put it back
              </Button>
            </div>
          </div>
          <ol className="min-h-0 flex-1 overflow-y-auto">
            {session.tracks.map((t) => {
              const ink = printInk(t.initials);
              return (
                <li
                  key={`${session.sessionNumber}-${t.position}`}
                  className="flex items-center gap-3 border-border border-b py-2 pr-4 pl-0"
                >
                  <span
                    aria-hidden="true"
                    className="w-1 self-stretch"
                    style={{ background: ink.ink }}
                  />
                  {t.artwork ? (
                    // biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it
                    <img
                      src={artworkUrl(t.artwork, ARTWORK_SIZES.row)}
                      alt=""
                      width={40}
                      height={40}
                      crossOrigin="anonymous"
                      loading="lazy"
                      className="size-10 shrink-0 border border-foreground object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center border border-foreground font-mono text-[10px]"
                      style={{ background: ink.ink, color: ink.on }}
                    >
                      {positionLabel(t.position, session.roundSize)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-bold text-sm leading-snug">
                      {t.title}
                    </span>
                    <span className="block break-words font-serif text-sm text-muted-foreground italic">
                      {t.artistName}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </aside>
  );
}
