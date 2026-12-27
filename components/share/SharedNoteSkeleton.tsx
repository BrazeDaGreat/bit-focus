/**
 * Shared Page - Loading Skeletons
 *
 * One placeholder for the route's loading screen and the viewer's own wait for
 * the snapshot, so nothing jumps between the two.
 *
 * @fileoverview Skeletons for the read-only shared page.
 */

import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PULSE =
  "[&_[data-slot=skeleton]]:animate-none motion-safe:[&_[data-slot=skeleton]]:animate-pulse";

/** Icon tile, title, meta line and a few body lines. */
export function SharedArticleSkeleton(): JSX.Element {
  return (
    <div aria-label="Loading shared page" className={PULSE}>
      <Skeleton className="size-14 rounded-2xl" />
      <Skeleton className="mt-5 h-10 w-2/3 rounded-lg" />
      <Skeleton className="mt-4 h-4 w-48 rounded-lg" />
      <div className="mt-10 space-y-3">
        <Skeleton className="h-5 w-full rounded-lg" />
        <Skeleton className="h-5 w-5/6 rounded-lg" />
        <Skeleton className="h-5 w-2/3 rounded-lg" />
      </div>
    </div>
  );
}

/** The top bar and reading column. */
export function SharedPageSkeleton(): JSX.Element {
  return (
    <div className="flex min-h-svh min-w-0 flex-1 flex-col bg-background">
      <div className={`mx-auto flex h-14 w-full max-w-5xl items-center px-3 sm:px-6 ${PULSE}`}>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="ml-auto h-9 w-24 rounded-lg" />
      </div>
      <div className="mx-auto w-full max-w-3xl flex-1 px-5 pb-16 pt-8 sm:px-8 sm:pt-14">
        <SharedArticleSkeleton />
      </div>
    </div>
  );
}
