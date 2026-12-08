"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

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
 * The crate side of the transition. Portalled to document.body, outside every
 * `@container` root (an ancestor with container-type becomes the containing
 * block for `position: fixed`), it lifts the disc out of the crate and starts
 * the navigation inside a transition. The deck mounts the same `disc-{n}`
 * name, so the browser morphs this disc onto the platter. The overlay never
 * awaits the morph: if the route does not change it hands control back.
 */
export function FlightOverlay({
  session,
  fromRect,
  mode,
  onDone,
}: {
  session: SleeveSession;
  /** Where the disc starts: its diameter is the rect's width. */
  fromRect: FlightRect;
  mode: ArrivalMode;
  /** Called only when navigation was abandoned; a normal run unmounts with the crate. */
  onDone: () => void;
}) {
  const router = useRouter();
  const discRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const aliveRef = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the run starts once per overlay; mode and session are fixed for its lifetime
  useEffect(() => {
    // StrictMode runs this effect, its cleanup and the effect again: the ref
    // keeps the run single, `aliveRef` keeps it from outliving a real unmount.
    aliveRef.current = true;
    const giveUp = window.setTimeout(() => {
      if (aliveRef.current) onDoneRef.current();
    }, ABANDON_MS);

    if (!startedRef.current) {
      startedRef.current = true;
      const disc = discRef.current;
      const go = () => {
        if (!aliveRef.current) return;
        startTransition(() => {
          router.push(`/sessions/${session.sessionNumber}`);
        });
      };
      if (!disc || mode === "reduced") {
        go();
      } else {
        const lift = disc.animate(
          [{ transform: "none" }, { transform: "translateY(-12px)" }],
          { duration: 330, easing: "ease-out", fill: "forwards" },
        );
        lift.finished.then(
          () => {
            // Freeze the lifted pose in the style so the old snapshot starts
            // from it, then drop the animation.
            disc.style.transform = "translateY(-12px)";
            lift.cancel();
            go();
          },
          () => go(),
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
      <FlightDisc
        ref={discRef}
        sessionNumber={session.sessionNumber}
        cover={track?.artwork ?? null}
        colors={session.colors}
        catalogue={session.catalogue}
        youtubeOnly={!track?.artwork && Boolean(track?.youtube)}
        style={{
          left: fromRect.left,
          top: fromRect.top,
          width: fromRect.width,
        }}
      />
    </div>,
    document.body,
  );
}
