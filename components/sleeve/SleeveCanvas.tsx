"use client";

import { useEffect, useRef } from "react";

import {
  getSleeve,
  sleeveFontsReady,
  subscribeSleeve,
} from "@/components/sleeve/sleeve-cache";
import { CANVAS_PX, type SleeveSession } from "@/lib/sleeve-layout";
import { cn } from "@/lib/utils";

/**
 * SSR renders the empty, fixed-aspect canvas (no layout shift); painting
 * happens only in the effect, after the shop fonts load. With `lazy`, the
 * cached sleeve is requested only once the canvas nears the viewport, which
 * with the loader's in-flight cap keeps the grid from firing ~480 image
 * requests at once.
 */
export function SleeveCanvas({
  session,
  size,
  lazy = false,
  className,
}: {
  session: SleeveSession;
  size: number | string;
  lazy?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let observer: IntersectionObserver | undefined;

    const start = async () => {
      await sleeveFontsReady();
      if (cancelled) return;
      const draw = () => {
        ctx.clearRect(0, 0, CANVAS_PX, CANVAS_PX);
        ctx.drawImage(getSleeve(session), 0, 0, CANVAS_PX, CANVAS_PX);
      };
      draw();
      unsubscribe = subscribeSleeve(session.sessionNumber, draw);
    };

    if (lazy && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer?.disconnect();
            void start();
          }
        },
        { rootMargin: "200px" },
      );
      observer.observe(canvas);
    } else {
      void start();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      unsubscribe?.();
    };
  }, [session, lazy]);

  return (
    <canvas
      ref={ref}
      width={CANVAS_PX}
      height={CANVAS_PX}
      role="img"
      aria-label={`Sleeve for ${session.catalogue}: ${session.title.replace("\n", " ")}`}
      style={{ width: size, aspectRatio: "1" }}
      className={cn("block border-2 border-foreground bg-card", className)}
    />
  );
}
