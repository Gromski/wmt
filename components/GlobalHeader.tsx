"use client";

import { LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListenPlatformToggle } from "@/components/ListenPlatformToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { cn, getInitials } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/sessions", label: "Sessions" },
  { href: "/analytics", label: "Analytics" },
];

// Record-shop SiteNav (Phase 5 UI-SPEC "Global shell"). The header is a
// container: under 640px of its own width the right cluster collapses to
// icon-only. `@max-[641px]` is exclusive in Tailwind v4, so 641 gives a
// "<= 640px" switch.
export function GlobalHeader() {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();
  const pathname = usePathname();

  async function handleSignOut() {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => router.push("/sign-in"),
        onError: () => {
          toast.error("Sign-out failed. Please try again.");
        }, // WR-02
      },
    });
  }

  return (
    <header
      className="@container sticky top-0 z-50 h-14 w-full border-b-2 border-foreground bg-card"
      style={{ viewTransitionName: "site-header" }}
    >
      <div className="mx-auto flex h-full max-w-[1080px] items-center justify-between gap-2 px-4 @min-[641px]:px-6">
        <Link
          href="/sessions"
          className="min-w-0 truncate text-base font-black uppercase tracking-tight"
        >
          Warwick Massive Tunage
        </Link>

        <nav className="flex shrink-0 items-center gap-2 @min-[641px]:gap-3">
          {NAV_LINKS.map((link) => {
            const current = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center font-condensed text-xs font-bold uppercase tracking-[2px]",
                  current
                    ? "underline decoration-2 underline-offset-8"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {link.label}
              </Link>
            );
          })}

          <ListenPlatformToggle />
          <ThemeToggle />

          {isPending && <div className="size-11" aria-hidden="true" />}

          {!isPending && !session && (
            <Button asChild variant="default" aria-label="Sign in">
              <Link href="/sign-in">
                <LogIn className="h-4 w-4" />
                <span className="@max-[641px]:hidden">Sign in</span>
              </Link>
            </Button>
          )}

          {!isPending && session && (
            <>
              <Avatar className="h-8 w-8">
                <AvatarFallback>
                  {getInitials(session.user.name)}
                </AvatarFallback>
              </Avatar>
              <span
                className="max-w-[16ch] truncate text-sm @max-[641px]:hidden"
                title={session.user.name}
              >
                {session.user.name}
              </span>
              <Button
                variant="ghost"
                aria-label="Sign out"
                onClick={handleSignOut}
              >
                <LogOut className="h-4 w-4" />
                <span className="@max-[641px]:hidden">Sign out</span>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
