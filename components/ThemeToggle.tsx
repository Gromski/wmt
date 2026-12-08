"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

// Day/night shop toggle. Defaults to the system theme (set on the provider);
// one click flips day<->night against the currently-resolved theme and
// next-themes remembers the choice. Guarded on mount to avoid a hydration
// mismatch — the resolved theme isn't known during SSR/static render.
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Reserve the 44px slot pre-mount so the header doesn't shift when the icon appears.
  if (!mounted) {
    return <div className="size-11" aria-hidden="true" />;
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      className="min-h-11 min-w-11"
      aria-label={isDark ? "Switch to day shop" : "Switch to night shop"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
