"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/**
 * Shop-styled 404. With `dynamicParams = false` on /sessions/[sessionNumber],
 * an unknown session number resolves to this root not-found file. The path is
 * read on the client so the copy can name the session; anything that is not
 * /sessions/{digits} gets the generic line. The server snapshot is empty, so
 * the prerendered page and the first hydration render agree (no mismatch) and
 * the session number appears right after hydration.
 */
const noopSubscribe = () => () => {};
const currentPath = () => window.location.pathname;
const serverPath = () => "";

export default function NotFound() {
  const pathname = useSyncExternalStore(noopSubscribe, currentPath, serverPath);
  const match = /^\/sessions\/(\d{1,6})\/?$/.exec(pathname);

  return (
    <main className="mx-auto max-w-[640px] px-4 py-16">
      <p className="font-mono text-muted-foreground text-xs">404</p>
      <h1 className="mt-1.5 mb-3 font-black text-[clamp(28px,6vw,40px)] leading-none tracking-[-0.03em]">
        No such record
      </h1>
      <p className="mb-6 font-serif text-[17px] italic">
        {match
          ? `There is no session ${Number(match[1])} in the archive.`
          : "There is nothing at this address in the archive."}
      </p>
      <Link
        href="/sessions"
        className="inline-flex min-h-[44px] items-center justify-center border-2 border-foreground bg-card px-4 font-bold text-base shadow-[var(--shadow-chip)] hover:bg-foreground hover:text-background"
      >
        Back to the crates
      </Link>
    </main>
  );
}
