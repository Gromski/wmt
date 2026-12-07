"use client";

import { AlertCircle, AlertTriangle, Check, Loader2, Play } from "lucide-react";
import Script from "next/script";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { AppleIdRecoveryReport } from "@/lib/apple-catalog-match";

// The Apple developer token is signed with a 1h expiry (lib/apple-dev-token.ts);
// re-configure MusicKit before it can go stale.
const DEV_TOKEN_MAX_AGE_MS = 50 * 60 * 1000;

function toastHttpError(status: number, body: { error?: string }) {
  if (status === 401) {
    toast.error("Your session expired. Please sign in again.");
  } else if (status === 403) {
    toast.error("Only admins can trigger imports.");
  } else {
    toast.error(body.error ?? `Request failed (${status}).`);
  }
}

export function ImportTriggerCard() {
  const [isRunning, setIsRunning] = useState(false);
  const [musicKitReady, setMusicKitReady] = useState(false);
  const musicKitRef = useRef<{
    instance: MusicKitInstance;
    configuredAt: number;
  } | null>(null);
  const musicKitInitRef = useRef<Promise<MusicKitInstance | null> | null>(null);
  const [progress, setProgress] = useState<{
    stage: string;
    current: number;
    total: number;
    message?: string;
  } | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<AppleIdRecoveryReport | null>(null);

  // Fetch a developer token and configure MusicKit. MusicKit v3's configure() is
  // ASYNC: getInstance() returns undefined until the returned promise resolves,
  // so the instance must be awaited (not fetched right after calling configure()).
  // Shared in-flight promise makes this idempotent (React strict mode / remounts);
  // `force` re-runs it (stale token). Resolves null on failure (already toasted).
  function prepareMusicKit(force = false): Promise<MusicKitInstance | null> {
    if (force || !musicKitInitRef.current) {
      musicKitInitRef.current = (async () => {
        try {
          const tokenRes = await fetch("/api/apple-token");
          if (!tokenRes.ok) {
            const body = await tokenRes.json().catch(() => ({}));
            toastHttpError(tokenRes.status, body as { error?: string });
            return null;
          }
          const { token } = (await tokenRes.json()) as { token: string };
          const instance = await window.MusicKit.configure({
            developerToken: token,
            app: { name: "Warwick Massive Tunage", build: "1.0" },
          });
          musicKitRef.current = { instance, configuredAt: Date.now() };
          setMusicKitReady(true);
          return instance;
        } catch (err) {
          console.error("[import] Apple Music setup failed", err);
          toast.error(
            "Could not set up Apple Music. Reload the page and retry.",
          );
          return null;
        }
      })().then((instance) => {
        if (!instance) musicKitInitRef.current = null; // allow a retry
        return instance;
      });
    }
    return musicKitInitRef.current;
  }

  async function handleStart() {
    setIsRunning(true);
    setSummary(null);
    setErrorLine(null);
    setRecovery(null);
    setProgress({
      stage: "auth",
      current: 0,
      total: 0,
      message: "Connecting to Apple Music...",
    });

    try {
      // Step 1: Use the MusicKit instance configured when the script became ready, so
      // authorize() is called straight from the click (user gesture required, Pitfall 7)
      // with no await in front of it. Only if the 1h developer token is about to expire
      // do we re-configure first (rare).
      const ready = musicKitRef.current;
      const instance =
        ready && Date.now() - ready.configuredAt < DEV_TOKEN_MAX_AGE_MS
          ? ready.instance
          : await prepareMusicKit(true);
      if (!instance) return;

      // Step 2: Authorize with Apple Music (opens the Apple ID popup)
      let musicUserToken: string;
      try {
        musicUserToken = await instance.authorize();
      } catch (err) {
        console.error("[import] Apple Music authorization failed", err);
        toast.error("Apple Music authorization failed or was cancelled.");
        return;
      }

      // Step 3: POST to /api/import and read SSE stream
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ musicUserToken }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toastHttpError(res.status, body as { error?: string });
        return;
      }

      if (!res.body) {
        toast.error("Import failed. No response stream received.");
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        // Split on SSE event delimiter (double newline)
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";

        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          const event = JSON.parse(part.slice(6)) as {
            type: string;
            stage?: string;
            current?: number;
            total?: number;
            message?: string;
            sessions?: number;
            tracks?: number;
            errors?: number;
            appleIdRecovery?: AppleIdRecoveryReport;
          };

          if (event.type === "progress") {
            setProgress({
              stage: event.stage ?? "",
              current: event.current ?? 0,
              total: event.total ?? 0,
              message: event.message,
            });
          } else if (event.type === "complete") {
            setProgress(null);
            setSummary(
              `${event.sessions} sessions imported, ${event.tracks} tracks stored.`,
            );
            setRecovery(event.appleIdRecovery ?? null);
            toast.success("Import complete");
          } else if (event.type === "error") {
            setErrorLine(event.message ?? "Unknown error");
            toast.error(event.message ?? "Import failed");
          }
        }
      }
    } catch (err) {
      console.error("[import] import request failed", err);
      toast.error(
        "Import failed. Could not reach the import endpoint. Check your connection and retry.",
      );
    } finally {
      setIsRunning(false);
      setProgress(null); // don't leave "Connecting to Apple Music..." up after a failure
    }
  }

  return (
    <>
      {/* MusicKit JS v3 CDN — loaded after interactive, sets window.MusicKit.
          onReady (vs onLoad) also fires when the card remounts with the script already loaded;
          the button stays disabled until MusicKit is configured. */}
      <Script
        src="https://js-cdn.music.apple.com/musickit/v3/musickit.js"
        strategy="afterInteractive"
        onReady={() => {
          void prepareMusicKit();
        }}
      />
      <Card>
        <CardHeader>
          <CardTitle>Sync sessions</CardTitle>
          <CardDescription>
            Fetch all sessions and tracks from the streaming platforms.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            variant="default"
            size="default"
            disabled={isRunning || !musicKitReady}
            onClick={handleStart}
            aria-busy={isRunning}
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Importing…
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Start import
              </>
            )}
          </Button>

          {/* D-04 replace-all warning — ALWAYS visible, informs admin before clicking */}
          <p className="flex items-start gap-2 text-sm text-amber-500/90">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>
              Re-importing will overwrite all manually entered dates and
              contributor assignments.
            </span>
          </p>

          {/* Progress bar + status line — shown while import is running */}
          {progress && (
            <div className="space-y-2">
              <Progress
                value={
                  progress.total > 0
                    ? Math.round((progress.current / progress.total) * 100)
                    : 0
                }
                className="h-2"
              />
              <p className="text-sm text-muted-foreground">
                {progress.message ?? `Stage: ${progress.stage}`}
              </p>
            </div>
          )}

          {/* Completion summary — shown after successful import */}
          {summary && (
            <p className="text-sm text-muted-foreground flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              {summary}
            </p>
          )}

          {/* Apple Music link recovery report (quick 261207-jub). Everything is
              rendered as React text; hrefs are numeric-ID URLs built server-side. */}
          {recovery &&
            (recovery.playParams > 0 ||
              recovery.search > 0 ||
              recovery.unrecovered.length > 0) && (
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Apple Music links recovered:{" "}
                  {recovery.playParams + recovery.search} ({recovery.playParams}{" "}
                  from library IDs, {recovery.search} by catalog search).{" "}
                  {recovery.unrecovered.length} still missing.
                </p>
                {recovery.searchMatches.length > 0 && (
                  <details className="text-sm text-muted-foreground">
                    <summary className="cursor-pointer">
                      Review {recovery.searchMatches.length} search-matched
                      tracks
                    </summary>
                    <ul className="space-y-1 pl-4 pt-1">
                      {recovery.searchMatches.map((m) => (
                        <li key={`${m.sessionNumber}-${m.appleId}-${m.title}`}>
                          S{m.sessionNumber}: {m.title} - {m.artistName} {"->"}{" "}
                          <a
                            href={m.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            {m.matchedTitle} - {m.matchedArtist}
                          </a>
                          {m.matchedAlbum ? ` (${m.matchedAlbum})` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {recovery.unrecovered.length > 0 && (
                  <details className="text-sm text-muted-foreground">
                    <summary className="cursor-pointer">
                      {recovery.unrecovered.length} tracks still without an
                      Apple Music link
                    </summary>
                    <ul className="space-y-1 pl-4 pt-1">
                      {recovery.unrecovered.map((t) => (
                        <li
                          key={`${t.sessionNumber}-${t.title}-${t.artistName}`}
                        >
                          S{t.sessionNumber}: {t.title} - {t.artistName}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}

          {/* Error line — shown when import fails */}
          {errorLine && (
            <p className="text-sm text-destructive flex items-center">
              <AlertCircle className="h-4 w-4 mr-2" />
              {errorLine}
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
