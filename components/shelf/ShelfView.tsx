import { SessionCard, type SessionCardPayload } from "@/components/SessionCard";
import { TooltipProvider } from "@/components/ui/tooltip";

/**
 * The flat, accessible sleeve shelf (SC-3 fallback). No hooks and no "use
 * client": it renders from the server page as the Suspense fallback, so the
 * prerendered /sessions is a working list of links before JavaScript runs.
 * Sleeve canvases are sized but blank until hydration. Columns follow the
 * page's `@container`: 1 under 640, 2 up to 900, then 3 and 4.
 */
export function ShelfView({ sessions }: { sessions: SessionCardPayload[] }) {
  return (
    <TooltipProvider>
      <ul className="mt-8 grid grid-cols-1 gap-8 @[640px]:grid-cols-2 @[900px]:grid-cols-3 @[1040px]:grid-cols-4">
        {sessions.map((session) => (
          <li key={session.sessionNumber}>
            <SessionCard session={session} />
          </li>
        ))}
      </ul>
    </TooltipProvider>
  );
}
