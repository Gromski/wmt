"use client";

import { useEffect, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  PLATFORM_STORAGE_KEY,
  type Platform,
  parsePlatform,
} from "@/lib/listen-platform";

// Listening-platform toggle for the header. The contract: the choice lives in
// localStorage; the blocking script in app/layout.tsx (PLATFORM_INIT_SCRIPT)
// copies it onto <html data-listen="spotify"> before first paint; and
// app/globals.css hides whichever [data-listen-variant] Listen link was not
// chosen. This component only writes the choice and mirrors it onto <html>, so
// there is no React context: the site is a static prerender with both hrefs
// already in the HTML, and nothing re-renders when the preference flips.
//
// Pre-mount it renders the same group with nothing selected (same footprint,
// no header shift, no hydration mismatch); after mount it reads the attribute
// the init script set. T-261209-r26-02: only the exact values "apple" and
// "spotify" are acted on, and the DOM only ever receives the literal "spotify".

export function ListenPlatformToggle() {
  const [platform, setPlatform] = useState<Platform | null>(null);

  useEffect(() => {
    setPlatform(
      parsePlatform(document.documentElement.getAttribute("data-listen")),
    );
  }, []);

  function choose(next: string) {
    // Radix reports "" when the active item is pressed again: keep the choice.
    if (next !== "apple" && next !== "spotify") return;
    try {
      localStorage.setItem(PLATFORM_STORAGE_KEY, next);
    } catch {
      // storage blocked (private mode): the choice still applies this visit
    }
    const root = document.documentElement;
    if (next === "spotify") root.setAttribute("data-listen", "spotify");
    else root.removeAttribute("data-listen");
    setPlatform(next);
  }

  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className="font-condensed text-xs font-bold uppercase tracking-[2px] text-muted-foreground @max-[641px]:hidden"
      >
        Listen on
      </span>
      <ToggleGroup
        type="single"
        size="sm"
        aria-label="Listen on"
        value={platform ?? ""}
        onValueChange={choose}
      >
        <ToggleGroupItem
          value="apple"
          aria-label="Apple Music"
          title="Open listen links in Apple Music"
          className="@max-[641px]:min-w-9 @max-[641px]:px-1"
        >
          <span aria-hidden="true" className="@max-[641px]:hidden">
            Apple
          </span>
          <span aria-hidden="true" className="@min-[641px]:hidden">
            AM
          </span>
        </ToggleGroupItem>
        <ToggleGroupItem
          value="spotify"
          aria-label="Spotify"
          title="Open listen links in Spotify"
          className="@max-[641px]:min-w-9 @max-[641px]:px-1"
        >
          <span aria-hidden="true" className="@max-[641px]:hidden">
            Spotify
          </span>
          <span aria-hidden="true" className="@min-[641px]:hidden">
            SP
          </span>
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
