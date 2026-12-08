"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { SessionCardPayload } from "@/components/SessionCard";
import { groupIntoCrates } from "@/lib/crates";

/**
 * The 3D crate dig. three.js lives in ./crate-scene and is reached only through
 * the dynamic import below, so /sessions in grid/table/timeline view and every
 * other route never download it (D-17, D-20). Any failure (chunk load, no
 * WebGL, lost context) hands the visitor to the grid through `onFallback`.
 */
export function CrateView({
  sessions,
  onFallback,
}: {
  sessions: SessionCardPayload[];
  onFallback: (reason: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  // Latest callback without re-running the scene effect when its identity changes.
  const fallbackRef = useRef(onFallback);
  useEffect(() => {
    fallbackRef.current = onFallback;
  }, [onFallback]);

  const model = useMemo(() => {
    const crates = groupIntoCrates(
      sessions.map((s) => ({
        sessionNumber: s.sessionNumber,
        year: s.sleeve.year,
      })),
    );
    const sleeves = new Map(sessions.map((s) => [s.sessionNumber, s.sleeve]));
    return { crates, sleeves };
  }, [sessions]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let disposed = false;
    let handle: { dispose: () => void } | undefined;
    let failedOnce = false;
    const fail = (reason: string) => {
      if (disposed || failedOnce) return;
      failedOnce = true;
      fallbackRef.current(reason);
    };
    // Read in the effect, never during render (SSR has no matchMedia).
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    (async () => {
      try {
        const { createCrateScene } = await import("./crate-scene");
        if (disposed) return;
        const created = createCrateScene({
          canvas,
          container,
          crates: model.crates,
          sessions: model.sleeves,
          reducedMotion,
          onChange: () => {},
          onFail: (reason) => fail(reason),
          onReady: () => {
            if (!disposed) setReady(true);
          },
        });
        if (disposed) {
          // Unmounted while the scene was being built (StrictMode, fast navigation).
          created.dispose();
          return;
        }
        handle = created;
      } catch {
        // Chunk-load error or a failure while building the scene.
        fail("chunk");
      }
    })();

    return () => {
      disposed = true;
      handle?.dispose();
      handle = undefined;
    };
  }, [model]);

  return (
    <div
      ref={containerRef}
      className="relative mt-8 overflow-hidden border-2 border-foreground bg-[radial-gradient(ellipse_at_50%_30%,var(--card),var(--background))]"
      style={{ height: "min(72vh, calc(100svh - 220px))" }}
    >
      {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: UI-SPEC gives the focusable canvas role="group" with a label; 05-06 adds the live region */}
      {/* biome-ignore lint/a11y/useSemanticElements: a <fieldset> cannot host a WebGL canvas */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="group"
        aria-label="Record crates"
        className="block h-full w-full cursor-grab touch-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      {!ready && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center font-mono text-xs text-muted-foreground">
          Pulling records…
        </p>
      )}
    </div>
  );
}
