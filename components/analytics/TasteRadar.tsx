"use client";

import { useEffect, useRef, useState } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from "recharts";

import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { CONTRIBUTOR_COLORS } from "@/lib/contributor-colors";
import { FAMILIES, type Family } from "@/lib/genre-families";

// Taste-shape radar (SC-6): the person's 8 genre-family shares against the
// dashed shop average. Every axis is share / max, where max is the largest
// share across ALL FOUR people (passed in, never computed per card), so the
// cards are directly comparable.
//
// The page is statically prerendered; Recharts only measures after hydration,
// so a Skeleton of identical size stands in until mount (no layout shift).

const RADAR_HEIGHT = 260;
const RADAR_HEIGHT_CLASS = "h-[260px]";
// Under this measured width the axis labels shrink to their first word.
const COMPACT_WIDTH = 300;

function topFamilies(shares: Record<Family, number>, count: number): Family[] {
  return [...FAMILIES]
    .map((family, index) => ({ family, index, share: shares[family] }))
    .filter((entry) => entry.share > 0)
    .sort((a, b) => b.share - a.share || a.index - b.index)
    .slice(0, count)
    .map((entry) => entry.family);
}

export function TasteRadar({
  initials,
  shares,
  average,
  max,
}: {
  initials: string;
  shares: Record<Family, number>;
  average: Record<Family, number>;
  max: number;
}) {
  const [mounted, setMounted] = useState(false);
  const [width, setWidth] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const compact = width > 0 && width < COMPACT_WIDTH;
  // Plot radius in px so the .33/.66/1 grid rings can be drawn explicitly
  // (PolarGrid takes ring radii in px). Margins are 12px a side.
  const plotRadius = Math.max(0, (Math.min(width, RADAR_HEIGHT) - 24) / 2);
  // Leave ~72px each side for the Space Mono axis labels ("Electronic").
  const outerRadius = Math.max(24, Math.min(plotRadius * 0.8, width / 2 - 72));
  const hasData = max > 0;
  if (!hasData) {
    return (
      <div
        className={`flex ${RADAR_HEIGHT_CLASS} w-full items-center justify-center text-sm text-muted-foreground`}
      >
        No genre data yet
      </div>
    );
  }

  const color = CONTRIBUTOR_COLORS[initials]?.bg ?? "var(--chart-1)";
  const chartConfig = {
    person: { label: "This person", color },
    average: { label: "Shop average", color: "var(--foreground)" },
  } satisfies ChartConfig;

  const data = FAMILIES.map((family) => ({
    family,
    label: compact ? family.split(" ")[0] : family,
    person: shares[family] / max,
    average: average[family] / max,
  }));

  const top = topFamilies(shares, 3);
  const ariaLabel = `Taste shape: ${top.join(", ")}`;

  return (
    <div ref={wrapperRef} role="img" aria-label={ariaLabel}>
      {mounted && width > 0 ? (
        <ChartContainer
          config={chartConfig}
          className={`${RADAR_HEIGHT_CLASS} aspect-auto w-full`}
        >
          <RadarChart
            data={data}
            startAngle={90}
            endAngle={-270}
            outerRadius={outerRadius}
            margin={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <PolarGrid
              polarRadius={[
                outerRadius * 0.33,
                outerRadius * 0.66,
                outerRadius,
              ]}
              stroke="var(--muted-foreground)"
              strokeDasharray="2 3"
              strokeOpacity={0.7}
            />
            <PolarRadiusAxis
              domain={[0, 1]}
              tick={false}
              axisLine={false}
              tickLine={false}
            />
            <PolarAngleAxis
              dataKey="label"
              tick={{
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                fill: "var(--foreground)",
              }}
            />
            <Radar
              dataKey="average"
              stroke="var(--foreground)"
              strokeOpacity={0.55}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              fill="none"
              dot={false}
              isAnimationActive={false}
            />
            <Radar
              dataKey="person"
              stroke={color}
              strokeWidth={2.5}
              fill={color}
              fillOpacity={0.28}
              dot={{ r: 2.6, fill: "var(--foreground)", stroke: "none" }}
              isAnimationActive={false}
            />
          </RadarChart>
        </ChartContainer>
      ) : (
        <Skeleton className={`${RADAR_HEIGHT_CLASS} w-full`} />
      )}
    </div>
  );
}
