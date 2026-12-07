"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface MissingAppleLinkRow {
  trackId: number;
  sessionNumber: number;
  title: string;
  artistName: string;
}

export type OverrideStatusProp =
  | "applied"
  | "superseded"
  | "not-applied"
  | "no-matching-track";

export interface AppleLinkOverrideRow {
  id: number;
  sessionNumber: number;
  title: string;
  artistName: string;
  appleId: string;
  url: string;
  status: OverrideStatusProp;
}

const STATUS_LABELS: Record<OverrideStatusProp, string> = {
  applied: "Linked",
  superseded: "Catalogue link now used",
  "not-applied": "Not applied — re-run import",
  "no-matching-track": "No matching track in archive",
};

export function AppleLinkOverridesCard({
  missing,
  overrides,
}: {
  missing: MissingAppleLinkRow[];
  overrides: AppleLinkOverrideRow[];
}) {
  const router = useRouter();
  const [inputs, setInputs] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  function authToast(status: number, action: string): boolean {
    if (status === 401) {
      toast.error("Your session expired. Please sign in again.");
      return true;
    }
    if (status === 403) {
      toast.error(`Only admins can ${action}.`);
      return true;
    }
    return false;
  }

  async function save(row: MissingAppleLinkRow) {
    const url = (inputs[row.trackId] ?? "").trim();
    if (url === "") return;
    setSavingId(row.trackId);
    try {
      const res = await fetch("/api/apple-link-overrides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: row.trackId, url }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        matched?: { title?: string | null; artistName?: string | null };
        warning?: string | null;
      };
      if (!res.ok) {
        if (!authToast(res.status, "save Apple Music links")) {
          toast.error(body.error ?? "Could not save the link — try again.");
        }
        return;
      }
      toast.success(
        `Linked "${row.title}" to ${body.matched?.title ?? "the song"} — ${body.matched?.artistName ?? "unknown artist"}`,
      );
      if (body.warning) toast.warning(body.warning);
      router.refresh();
    } catch {
      toast.error("Could not save the link — try again.");
    } finally {
      setSavingId(null);
    }
  }

  async function remove(row: AppleLinkOverrideRow) {
    setRemovingId(row.id);
    try {
      const res = await fetch(`/api/apple-link-overrides?id=${row.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!authToast(res.status, "remove Apple Music links")) {
          toast.error(body.error ?? "Could not remove the link — try again.");
        }
        return;
      }
      toast.success("Link removed");
      router.refresh();
    } catch {
      toast.error("Could not remove the link — try again.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Missing Apple Music links</CardTitle>
        <CardDescription>
          Tracks the import could not link. Paste the song&apos;s Apple Music
          link from the UK store (Share &gt; Copy Link), an album link with ?i=,
          or a numeric song ID.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {missing.length > 0 && (
          <div className="space-y-4">
            {missing.map((row) => {
              const value = inputs[row.trackId] ?? "";
              const saving = savingId === row.trackId;
              return (
                <div key={row.trackId} className="space-y-2">
                  <p className="text-sm">
                    S{row.sessionNumber} · {row.title} — {row.artistName}
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="url"
                      placeholder="https://music.apple.com/gb/album/…?i=…"
                      aria-label={`Apple Music link for ${row.title}`}
                      value={value}
                      disabled={saving}
                      onChange={(e) =>
                        setInputs((prev) => ({
                          ...prev,
                          [row.trackId]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !saving) save(row);
                      }}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-50"
                    />
                    <Button
                      disabled={saving || value.trim() === ""}
                      onClick={() => save(row)}
                      aria-busy={saving}
                    >
                      {saving ? "Saving…" : "Save"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {overrides.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Manual links</h3>
            {overrides.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm">
                    S{row.sessionNumber} · {row.title} — {row.artistName}
                  </p>
                  <div className="flex items-center gap-2">
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-muted-foreground underline"
                    >
                      Apple Music
                    </a>
                    <Badge
                      variant={
                        row.status === "applied" ? "default" : "secondary"
                      }
                    >
                      {STATUS_LABELS[row.status]}
                    </Badge>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={removingId === row.id}
                  onClick={() => remove(row)}
                  aria-busy={removingId === row.id}
                >
                  {removingId === row.id ? "Removing…" : "Remove"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
