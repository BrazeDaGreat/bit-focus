/**
 * Phone Header
 *
 * Almost nothing: Timer, Tasks and More title themselves, so they get only the
 * status-bar gap. Pages reached from More get a way back and their name. Being
 * offline, or sync failing, adds one line in words under either.
 *
 * @fileoverview Top of every phone screen
 */

"use client";

import type { JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, CloudAlert, WifiOff } from "lucide-react";
import { useOnline } from "@/components/OfflineIndicator";
import { useAuth } from "@/hooks/useAuth";
import { useSync } from "@/hooks/useSync";
import { MORE_APP, MORE_PAGES, isTasksPath, isTimerPath } from "./nav";

export default function PhoneHeader(): JSX.Element {
  const pathname = usePathname();
  const isTab = isTimerPath(pathname) || isTasksPath(pathname) || pathname === "/more";
  const page = [...MORE_PAGES, ...MORE_APP].find((item) => pathname === item.url || pathname.startsWith(`${item.url}/`));

  return (
    <div className="sticky top-0 z-20 shrink-0 bg-background">
      <div className="h-[env(safe-area-inset-top)]" aria-hidden="true" />
      {!isTab && (
        <header className="flex h-14 items-center gap-1 pr-4 pl-1 wide:h-12">
          <Link
            href="/more"
            aria-label="Back to More"
            className="grid size-12 shrink-0 touch-manipulation place-items-center rounded-xl text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </Link>
          <h1 className="truncate text-xl font-semibold tracking-tight">{page?.title ?? "BIT Focus"}</h1>
        </header>
      )}
      <PhoneStatus />
    </div>
  );
}

function PhoneStatus(): JSX.Element | null {
  const online = useOnline();
  const signedIn = useAuth((s) => s.user !== null);
  const syncFailed = useSync((s) => s.status === "error");

  if (!online) {
    return (
      <p role="status" className="flex min-h-9 items-center justify-center gap-2 bg-muted/60 px-4 text-sm text-muted-foreground">
        <WifiOff className="size-4 shrink-0" aria-hidden="true" />
        Offline. Everything saves on this phone.
      </p>
    );
  }
  if (!signedIn || !syncFailed) return null;
  return (
    <Link
      href="/settings#account"
      role="status"
      className="flex min-h-12 touch-manipulation items-center justify-center gap-2 bg-destructive/12 px-4 text-sm font-medium text-destructive focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-destructive"
    >
      <CloudAlert className="size-4 shrink-0" aria-hidden="true" />
      Sync failed. It will try again.
    </Link>
  );
}
