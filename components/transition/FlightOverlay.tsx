"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { getSleeve } from "@/components/sleeve/sleeve-cache";
import type { SleeveSession } from "@/lib/sleeve-layout";
import { type ArrivalMode, FlightDisc } from "./FlightDisc";

export type FlightRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** Longest the overlay waits for the route to change before giving up. */
const ABANDON_MS = 5000;

/**
 * Every ritual duration is scaled by the mode factor rather than keeping a
 * separate timeline per mode (crate-to-deck-transition.md "Motion patterns").
 * Snappy is x0.6; the first-open ritual (05-11) is x1.
 */
const MODE_K: Record<ArrivalMode, number> = {
  ritual: 1,
  snappy: 0.6,
  reduced: 1,
};
const RISE_MS = 550;
const SCRIM_MS = 650;
const FLIGHT_MS = 700;
const REDUCED_FADE_MS = 200;
/** The disc is a touch smaller than the sleeve it slides out of (sketch 006: 1.04 / 1.1). */
const DISC_TO_SLEEVE = 0.945;

/**
 * The crate side of the transition. Portalled to document.body, outside every
 * `@container` root (an ancestor with container-type becomes the containing
 * block for `position: fixed`), it takes over from the 3D sleeve, slides the
 * disc out of the sleeve's top and starts the navigation inside a transition.
 * The deck mounts the same `disc-{n}` name, so the browser morphs this disc
 * onto the platter. The overlay never awaits the morph: if the route does not
 * change it hands control back, and without view transitions the deck lands the
 * record by itself.
 *
 * - `snappy` with a `sleeveRect`: the cached sleeve is drawn at the projected
 *   3D sleeve's rect with the disc tucked behind it, the disc rises clear of
 *   the sleeve (x0.6 durations), the crate fades behind a paper scrim.
 * - `snappy` without one (a failed projection): the disc starts at `fromRect`.
 * - `reduced`: no disc flight, a 200ms paper cross-fade, then the navigation.
 */
export function FlightOverlay({
  session,
  fromRect,
  mode,
  sleeveRect,
  onDone,
  onNavigate,
}: {
  session: SleeveSession;
  /** Fallback disc start (its width is the diameter) when there is no sleeveRect. */
  fromRect: FlightRect;
  mode: ArrivalMode;
  /** The projected 3D sleeve, in client pixels. */
  sleeveRect?: FlightRect;
  /** Called only when navigation was abandoned; a normal run unmounts with the crate. */
  onDone: () => void;
  /** The navigation to the deck has started (the session counts as opened). */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const scrimRef = useRef<HTMLDivElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const sleeveCanvasRef = useRef<HTMLCanvasElement>(null);
  const startedRef = useRef(false);
  const aliveRef = useRef(false);
  const onDoneRef = useRef(onDone);
  const onNavigateRef = useRef(onNavigate);
  useEffect(() => {
    onDoneRef.current = onDone;
    onNavigateRef.current = onNavigate;
  }, [onDone, onNavigate]);

  const useSleeve = mode !== "reduced" && sleeveRect !== undefined;
  // Disc geometry: tucked centred behind the sleeve, or at the fallback rect.
  const discSize = useSleeve
    ? Math.min(sleeveRect.width, sleeveRect.height) * DISC_TO_SLEEVE
    : fromRect.width;
  const discLeft = useSleeve
    ? sleeveRect.left + sleeveRect.width / 2 - discSize / 2
    : fromRect.left;
  const discTop = useSleeve
    ? sleeveRect.top + sleeveRect.height / 2 - discSize / 2
    : fromRect.top;
  // Far enough to clear the sleeve's top edge with the whole disc, so nothing
  // of it is still occluded when the browser snapshots it.
  const rise = useSleeve ? sleeveRect.height / 2 + discSize / 2 + 8 : 12;

  // Draw the shared sleeve canvas at the 3D sleeve's rect, before the first
  // paint, so the hand-off from the WebGL sleeve shows no blank frame.
  useLayoutEffect(() => {
    const canvas = sleeveCanvasRef.current;
    if (!canvas || !sleeveRect) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(sleeveRect.width * dpr));
    canvas.height = Math.max(1, Math.round(sleeveRect.height * dpr));
    const g = canvas.getContext("2d");
    if (g) g.drawImage(getSleeve(session), 0, 0, canvas.width, canvas.height);
  }, [session, sleeveRect]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the run starts once per overlay; mode, session and geometry are fixed for its lifetime
  useEffect(() => {
    // StrictMode runs this effect, its cleanup and the effect again: the ref
    // keeps the run single, `aliveRef` keeps it from outliving a real unmount.
    aliveRef.current = true;
    const giveUp = window.setTimeout(() => {
      if (aliveRef.current) onDoneRef.current();
    }, ABANDON_MS);

    if (!startedRef.current) {
      startedRef.current = true;
      const k = MODE_K[mode];
      const scrim = scrimRef.current;
      const disc = discRef.current;
      const go = (flightMs: number) => {
        if (!aliveRef.current) return;
        document.documentElement.style.setProperty(
          "--disc-fly-ms",
          `${flightMs}ms`,
        );
        startTransition(() => {
          router.push(`/sessions/${session.sessionNumber}`);
        });
        onNavigateRef.current?.();
      };
      const fade = (ms: number) =>
        scrim?.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: ms,
          easing: "ease-out",
          fill: "forwards",
        });

      if (mode === "reduced" || !disc) {
        // No flight: a short paper cross-fade, then the deck arrives seated.
        const f = fade(REDUCED_FADE_MS);
        if (f)
          f.finished.then(
            () => go(0),
            () => go(0),
          );
        else go(0);
      } else {
        const scrimFade = fade(SCRIM_MS * k);
        const lift = disc.animate(
          [{ transform: "none" }, { transform: `translateY(${-rise}px)` }],
          { duration: RISE_MS * k, easing: "ease-out", fill: "forwards" },
        );
        Promise.all([lift.finished, scrimFade?.finished]).then(
          () => {
            // Freeze the lifted pose in the style so the old snapshot starts
            // from it, then drop the animations.
            disc.style.transform = `translateY(${-rise}px)`;
            lift.cancel();
            if (scrim) {
              scrim.style.opacity = "1";
              scrimFade?.cancel();
            }
            go(FLIGHT_MS * k);
          },
          () => go(FLIGHT_MS * k),
        );
      }
    }

    return () => {
      aliveRef.current = false;
      window.clearTimeout(giveUp);
    };
  }, []);

  const track = session.tracks[0];
  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[9000]"
      aria-hidden="true"
    >
      <div
        ref={scrimRef}
        className="absolute inset-0 bg-background opacity-0"
      />
      {mode !== "reduced" && (
        <FlightDisc
          ref={discRef}
          sessionNumber={session.sessionNumber}
          cover={track?.artwork ?? null}
          colors={session.colors}
          catalogue={session.catalogue}
          youtubeOnly={!track?.artwork && Boolean(track?.youtube)}
          style={{ left: discLeft, top: discTop, width: discSize }}
        />
      )}
      {useSleeve && (
        // Painted after the disc so the disc starts hidden behind it.
        <canvas
          ref={sleeveCanvasRef}
          className="absolute"
          style={{
            left: sleeveRect.left,
            top: sleeveRect.top,
            width: sleeveRect.width,
            height: sleeveRect.height,
          }}
        />
      )}
    </div>,
    document.body,
  );
}
