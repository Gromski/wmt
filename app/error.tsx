"use client";

/**
 * Root error boundary. It renders fixed shop copy only: the error object is
 * never read or shown (T-05-30), so no message, digest or stack can reach a
 * public page.
 */
export default function ShopError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-[640px] px-4 py-16">
      <h1 className="mb-3 font-black text-[clamp(28px,6vw,40px)] leading-none tracking-[-0.03em]">
        {"The shop didn't open"}
      </h1>
      <p className="mb-6 font-serif text-[17px] italic">
        The archive failed to load. Refresh to try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-[44px] items-center justify-center border-2 border-foreground bg-card px-4 font-bold text-base shadow-[var(--shadow-chip)] hover:bg-foreground hover:text-background"
      >
        Try again
      </button>
    </main>
  );
}
