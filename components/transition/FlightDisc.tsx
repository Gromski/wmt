"use client";

import { type CSSProperties, type Ref, ViewTransition } from "react";

import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import type { YearColors } from "@/lib/year-colors";

/**
 * Which landing the next deck mount should play. `ritual` is the first-open
 * gatefold (05-11), `snappy` the repeat-open flight, `reduced` the 200ms
 * cross-fade with the record already seated.
 */
export type ArrivalMode = "ritual" | "snappy" | "reduced";

type Arrival = { sessionNumber: number; mode: ArrivalMode };

// The crate-to-deck hand-off lives in module memory only. A soft navigation
// keeps this module alive, so the deck can read what the crate set a moment
// ago; a direct load or a refresh starts with nothing and renders the seated
// record. Browser storage is deliberately not used: its value would differ
// between the prerender and the hydration (T-05-18).
let arrival: Arrival | null = null;

export function setArrival(next: Arrival): void {
  arrival = next;
}

/** Non-destructive: the arrival for this session, or null. */
export function peekArrival(sessionNumber: number): Arrival | null {
  return arrival && arrival.sessionNumber === sessionNumber ? arrival : null;
}

export function clearArrival(): void {
  arrival = null;
}

/**
 * The one disc object (UI-SPEC "Crate → deck transition"): the same HTML disc
 * is lifted out of the crate overlay and sits over the deck's platter. Both
 * trees name it `disc-{n}`, so React pairs them across the route change and
 * the browser morphs one into the other. The label is track 1's cover, or the
 * year colour with the catalogue number when there is no cover, so it matches
 * the deck's centre label and the hand-off is invisible.
 *
 * Exactly one element per tree may carry a given `disc-{n}` name. Position and
 * size come from the caller through `style`; the disc is square.
 */
export function FlightDisc({
  sessionNumber,
  cover,
  colors,
  catalogue,
  youtubeOnly = false,
  onLand,
  style,
  ref,
}: {
  sessionNumber: number;
  /** Apple artwork TEMPLATE ({w}x{h}); sized here through artworkUrl(). */
  cover: string | null;
  colors: YearColors;
  catalogue: string;
  youtubeOnly?: boolean;
  /** Called when the shared-element transition into this disc has finished. */
  onLand?: () => void;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    // Only the pairing is wanted: no enter/exit/update animation of its own, so
    // a miss (no pair) lets the disc ride the page cross-fade instead.
    <ViewTransition
      name={`disc-${sessionNumber}`}
      default="none"
      share="disc-fly"
      onShare={() => () => onLand?.()}
    >
      <div
        ref={ref}
        aria-hidden="true"
        className="absolute rounded-full"
        style={{
          containerType: "inline-size",
          aspectRatio: "1",
          background:
            "linear-gradient(135deg, transparent 20%, rgba(255,255,255,.13) 36%, transparent 48%, transparent 70%, rgba(255,255,255,.07) 80%, transparent 90%), repeating-radial-gradient(circle closest-side, rgba(255,255,255,.035) 0 .5%, transparent .5% 2.6%), radial-gradient(circle closest-side, #161616 0 35%, #111 35% 100%)",
          boxShadow: "0 10px 28px rgba(0,0,0,.45)",
          ...style,
        }}
      >
        <div
          className="absolute overflow-hidden rounded-full"
          style={{
            left: "33.9%",
            top: "33.9%",
            width: "32.2%",
            height: "32.2%",
            background: colors.bg,
            color: colors.fg,
            boxShadow: "0 0 0 .5cqw #0b0b0b",
          }}
        >
          {cover ? (
            // biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it
            <img
              src={artworkUrl(cover, ARTWORK_SIZES.hero)}
              alt=""
              crossOrigin="anonymous"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <span className="grid size-full place-content-center text-center font-bold leading-snug">
              <span style={{ fontSize: "3.3cqw", letterSpacing: ".5cqw" }}>
                {catalogue}
              </span>
              <span style={{ fontSize: "2.5cqw", fontWeight: 400 }}>
                {youtubeOnly ? "▶ YOUTUBE" : ""}
              </span>
            </span>
          )}
        </div>
      </div>
    </ViewTransition>
  );
}
