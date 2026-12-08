import { type ReactNode, useId } from "react";

import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import type { YearColors } from "@/lib/year-colors";

const CX = 314;
const CY = 270;

// Platter grooves and strobe dots are pure geometry: computed once.
const GROOVES: { r: number; opacity: number }[] = [];
for (let r = 72; r < 197; r += 2.3) {
  GROOVES.push({ r: Number(r.toFixed(1)), opacity: r % 9 < 2.3 ? 0.9 : 0.45 });
}
const STROBE = [217, 211, 205].map((r, i) => ({
  r,
  stroke: i === 1 ? "#3a3a38" : "#2a2a28",
  dash: `1.3 ${((2 * Math.PI * r) / (90 + i * 6) - 1.3).toFixed(2)}`,
}));
const PITCH_TICKS: { y: number; x2: number }[] = [];
for (let y = 306; y <= 446; y += 10) {
  PITCH_TICKS.push({ y, x2: y === 376 ? 704 : 698 });
}

/**
 * Direct-drive deck drawn after a Technics SL-1210 (unbranded "WMT DECKS"),
 * ported from sketch 004's deckSVG() as JSX. Never injected as a string: every
 * text node is React-escaped (T-05-15). The record group spins only while
 * `spinning` and never under reduced motion; the sheen sits above it and stays
 * still. The centre label is the current pick's cover, or a year-colour label
 * with the catalogue number when that pick has no art. During a crate-to-deck
 * arrival the record is hidden and `overlay` (the HTML flight disc) sits in
 * its place until it lands.
 */
export function Deck({
  coverTemplate,
  colors,
  catalogue,
  armDeg,
  spinning,
  reducedMotion,
  youtubeOnly = false,
  hideRecord = false,
  armMs = 1100,
  overlay = null,
}: {
  coverTemplate: string | null;
  colors: YearColors;
  catalogue: string;
  armDeg: number;
  spinning: boolean;
  reducedMotion: boolean;
  youtubeOnly?: boolean;
  /** Hides the SVG record while the HTML flight disc stands in for it. */
  hideRecord?: boolean;
  /** Tonearm cue length; the crate-to-deck arrival scales it. */
  armMs?: number;
  /** Rendered over the platter inside the same tilt as the SVG (the flight disc). */
  overlay?: ReactNode;
}) {
  // useId output can carry characters (":") that are awkward inside url(#...).
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `${name}-${uid}`;
  const ref = (name: string) => `url(#${id(name)})`;
  const animate = spinning && !reducedMotion;

  return (
    <div
      className="deck-wrap relative"
      style={{ perspective: "1600px" }}
      data-spinning={spinning ? "true" : "false"}
    >
      <svg
        className="deck1210 block h-auto w-full [transform-origin:50%_100%] [transform:rotateX(12deg)] @max-[641px]:[transform:rotateX(6deg)]"
        style={{ filter: "drop-shadow(0 26px 26px rgba(40,30,10,.38))" }}
        viewBox="0 0 750 560"
        role="img"
        aria-label="Turntable"
      >
        <defs>
          <linearGradient id={id("plinth")} x1="0" y1="0" x2=".35" y2="1">
            <stop offset="0" stopColor="#f7f7f4" />
            <stop offset="1" stopColor="#d9d9d4" />
          </linearGradient>
          <pattern
            id={id("brush")}
            width="3"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="1"
              y1="0"
              x2="1"
              y2="10"
              stroke="#000"
              strokeOpacity=".025"
            />
          </pattern>
          <radialGradient id={id("platterEdge")} cx=".4" cy=".35" r=".8">
            <stop offset="0" stopColor="#e2e2de" />
            <stop offset=".7" stopColor="#a9a9a4" />
            <stop offset="1" stopColor="#7d7d78" />
          </radialGradient>
          <linearGradient id={id("sheen")} x1="0" y1="0" x2="1" y2="1">
            <stop offset=".2" stopColor="#fff" stopOpacity="0" />
            <stop offset=".36" stopColor="#fff" stopOpacity=".13" />
            <stop offset=".48" stopColor="#fff" stopOpacity="0" />
            <stop offset=".7" stopColor="#fff" stopOpacity="0" />
            <stop offset=".8" stopColor="#fff" stopOpacity=".07" />
            <stop offset=".9" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id("metal")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fbfbfb" />
            <stop offset=".55" stopColor="#bdbdb9" />
            <stop offset="1" stopColor="#85857f" />
          </linearGradient>
          <clipPath id={id("labelClip")}>
            <circle cx={CX} cy={CY} r="64" />
          </clipPath>
          <filter id={id("dsh")} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="3" dy="5" stdDeviation="4" floodOpacity=".35" />
          </filter>
          <filter
            id={id("glow")}
            x="-200%"
            y="-200%"
            width="500%"
            height="500%"
          >
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* plinth */}
        <rect
          x="8"
          y="8"
          width="734"
          height="544"
          rx="16"
          fill={ref("plinth")}
          stroke="#c4c4bf"
        />
        <rect
          x="8"
          y="8"
          width="734"
          height="544"
          rx="16"
          fill={ref("brush")}
        />
        <circle
          cx="110"
          cy="92"
          r="30"
          fill="#ecece8"
          stroke="#c6c6c1"
          strokeWidth="2"
        />
        <path
          d="M86 84 A26 26 0 0 1 134 84"
          fill="none"
          stroke="#b9b9b4"
          strokeWidth="3"
        />

        {/* platter rim and strobe dots */}
        <circle
          cx={CX}
          cy={CY}
          r="226"
          fill={ref("platterEdge")}
          filter={ref("dsh")}
        />
        <circle cx={CX} cy={CY} r="220" fill="#9d9d98" />
        {STROBE.map((s) => (
          <circle
            key={s.r}
            cx={CX}
            cy={CY}
            r={s.r}
            fill="none"
            stroke={s.stroke}
            strokeWidth="3.2"
            strokeDasharray={s.dash}
          />
        ))}
        <circle cx={CX} cy={CY} r="202" fill="#1a1a1a" />

        {/* the record: the only thing that spins */}
        <g
          className="deck-rec"
          style={{
            transformOrigin: `${CX}px ${CY}px`,
            animation: animate ? "deck-spin 1.8s linear infinite" : undefined,
            visibility: hideRecord ? "hidden" : undefined,
          }}
        >
          <circle cx={CX} cy={CY} r="199" fill="#111" />
          {GROOVES.map((g) => (
            <circle
              key={g.r}
              cx={CX}
              cy={CY}
              r={g.r}
              fill="none"
              stroke="#2b2b2b"
              strokeOpacity={g.opacity}
              strokeWidth=".6"
            />
          ))}
          <circle cx={CX} cy={CY} r="70" fill="#161616" />
          {coverTemplate ? (
            <image
              href={artworkUrl(coverTemplate, ARTWORK_SIZES.hero)}
              crossOrigin="anonymous"
              x="250"
              y="206"
              width="128"
              height="128"
              clipPath={ref("labelClip")}
              preserveAspectRatio="xMidYMid slice"
            />
          ) : (
            <g>
              <circle cx={CX} cy={CY} r="64" fill={colors.bg} />
              <text
                x={CX}
                y="266"
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fill={colors.fg}
                letterSpacing="2"
              >
                {catalogue}
              </text>
              <text
                x={CX}
                y="286"
                textAnchor="middle"
                fontSize="10"
                fill={colors.fg}
              >
                {youtubeOnly ? "▶ YOUTUBE" : ""}
              </text>
            </g>
          )}
          <circle
            cx={CX}
            cy={CY}
            r="64"
            fill="none"
            stroke="#0b0b0b"
            strokeWidth="2"
          />
        </g>
        <circle
          cx={CX}
          cy={CY}
          r="199"
          fill={ref("sheen")}
          pointerEvents="none"
        />
        <circle
          cx={CX}
          cy={CY}
          r="5"
          fill="#d8d8d4"
          stroke="#777"
          strokeWidth="1"
        />

        {/* power knob and light */}
        <circle
          cx="84"
          cy="420"
          r="21"
          fill="#2a2a2a"
          stroke="#111"
          strokeWidth="2"
        />
        <circle cx="84" cy="420" r="13" fill="#4a4a4a" />
        <line x1="84" y1="409" x2="84" y2="415" stroke="#ddd" strokeWidth="2" />
        <circle cx="113" cy="413" r="4" fill="#ff3030" filter={ref("glow")} />

        {/* start/stop, 33/45 */}
        <rect
          x="58"
          y="456"
          width="94"
          height="64"
          rx="4"
          fill="#f5f5f2"
          stroke="#9a9a95"
          strokeWidth="1.5"
          filter={ref("dsh")}
        />
        <text
          x="105"
          y="493"
          textAnchor="middle"
          fontSize="12"
          fontWeight="700"
          fill="#3a3a38"
        >
          start · stop
        </text>
        <rect
          x="166"
          y="500"
          width="78"
          height="18"
          rx="2"
          fill="#ededea"
          stroke="#a7a7a2"
        />
        <text x="182" y="513" fontSize="10" fontWeight="700" fill="#444">
          33
        </text>
        <rect
          x="199"
          y="506"
          width="9"
          height="5"
          rx="1"
          style={{
            fill: spinning ? "#4aa8ff" : "#6b6b66",
            transition: "fill .2s",
          }}
        />
        <text x="218" y="513" fontSize="10" fontWeight="700" fill="#444">
          45
        </text>

        {/* strobe lamp and nameplate */}
        <circle
          cx="430"
          cy="500"
          r="11"
          fill="#c9c9c4"
          stroke="#8a8a85"
          strokeWidth="2"
        />
        <circle cx="430" cy="500" r="4" fill="#6fb7ff" filter={ref("glow")} />
        <text
          x="476"
          y="495"
          fontSize="15"
          fontWeight="700"
          fill="#2a2a28"
          style={{ fontFamily: "var(--font-display)" }}
        >
          WMT DECKS
        </text>
        <text x="476" y="511" fontSize="9" fill="#555">
          Direct Drive Turntable System · SL-WMT33
        </text>

        {/* pitch fader */}
        <rect x="672" y="296" width="14" height="160" rx="3" fill="#2c2c2a" />
        {PITCH_TICKS.map((t) => (
          <line
            key={t.y}
            x1="692"
            y1={t.y}
            x2={t.x2}
            y2={t.y}
            stroke="#7a7a76"
            strokeWidth="1"
          />
        ))}
        <rect
          x="660"
          y="367"
          width="38"
          height="18"
          rx="3"
          fill="#e7e7e3"
          stroke="#85857f"
          filter={ref("dsh")}
        />
        <line x1="664" y1="376" x2="694" y2="376" stroke="#85857f" />
        <circle cx="660" cy="292" r="3.5" fill="#4aa8ff" filter={ref("glow")} />
        <text x="672" y="474" fontSize="9" fill="#777">
          pitch adj.
        </text>

        {/* tonearm base, cue lever and arm rest */}
        <circle cx="600" cy="150" r="70" fill="#1d1d1c" filter={ref("dsh")} />
        <circle
          cx="600"
          cy="150"
          r="60"
          fill="none"
          stroke="#3a3a38"
          strokeWidth="2"
        />
        <circle
          cx="600"
          cy="150"
          r="28"
          fill="#2b2b2a"
          stroke="#6d6d69"
          strokeWidth="2"
        />
        <rect
          x="676"
          y="206"
          width="12"
          height="40"
          rx="3"
          fill="#d1d1cd"
          stroke="#888"
        />
        <rect x="604" y="410" width="26" height="12" rx="3" fill="#2d2d2b" />

        {/* the S-arm: pivots at (600,150), rests at 0deg, lands at 31deg */}
        <g
          className="deck-arm"
          style={{
            transform: `translate(600px, 150px) rotate(${armDeg}deg)`,
            transition: reducedMotion
              ? "none"
              : `transform ${armMs}ms cubic-bezier(.3,.7,.2,1)`,
          }}
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="-50"
            stroke="#9c9c97"
            strokeWidth="7"
          />
          <rect
            x="-17"
            y="-100"
            width="34"
            height="50"
            rx="7"
            fill={ref("metal")}
            stroke="#6f6f6a"
            filter={ref("dsh")}
          />
          <rect x="-13" y="-56" width="26" height="9" rx="2" fill="#2d2d2b" />
          <path
            d="M0 0 C 0 110, 16 168, 9 214 S -13 262, -8 280"
            fill="none"
            stroke="#8b8b86"
            strokeWidth="9"
            strokeLinecap="round"
            filter={ref("dsh")}
          />
          <path
            d="M0 0 C 0 110, 16 168, 9 214 S -13 262, -8 280"
            fill="none"
            stroke="#ededea"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M-1.5 0 C -1.5 110, 14 168, 7 214"
            fill="none"
            stroke="#fff"
            strokeWidth="1.4"
            strokeOpacity=".9"
          />
          <g transform="translate(-8 280) rotate(14)">
            <rect
              x="-15"
              y="-4"
              width="30"
              height="30"
              rx="3"
              fill="#dcdcd8"
              stroke="#83837e"
            />
            <line
              x1="14"
              y1="4"
              x2="38"
              y2="-8"
              stroke="#cfcfcb"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <rect x="-10" y="14" width="20" height="14" rx="2" fill="#1f1f1e" />
          </g>
          <circle
            cx="0"
            cy="0"
            r="15"
            fill="#b9b9b5"
            stroke="#4d4d4a"
            strokeWidth="2"
          />
          <circle cx="0" cy="0" r="5" fill="#6a6a66" />
        </g>
      </svg>
      {overlay ? (
        <div className="pointer-events-none absolute inset-0 [transform-origin:50%_100%] [transform:rotateX(12deg)] @max-[641px]:[transform:rotateX(6deg)]">
          {overlay}
        </div>
      ) : null}
    </div>
  );
}
