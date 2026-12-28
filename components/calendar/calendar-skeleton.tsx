import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PULSE = "animate-none motion-safe:animate-pulse";

/** The grid's placeholder until sessions and blocks first load. */
export function CalendarGridSkeleton(): JSX.Element {
  return (
    <div
      className="h-full min-h-96 rounded-2xl bg-muted/40 p-4"
      role="status"
      aria-label="Loading calendar"
    >
      <div className="mb-4 h-16 rounded-xl bg-muted/60" />
      <div className="grid h-3/4 grid-cols-7 gap-3">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="rounded-xl bg-muted/40" />
        ))}
      </div>
    </div>
  );
}

/** The whole page, before its code has arrived. */
export function CalendarSkeleton(): JSX.Element {
  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[560px] min-w-0 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-2 px-3 py-3 md:px-5">
        <Skeleton className={`h-9 w-16 rounded-lg ${PULSE}`} />
        <Skeleton className={`h-9 w-20 rounded-lg ${PULSE}`} />
        <Skeleton className={`h-4 w-40 ${PULSE}`} />
        <Skeleton className={`ml-auto h-11 w-48 rounded-xl ${PULSE}`} />
      </div>
      <div className="flex min-h-0 flex-1 gap-2">
        <div className="hidden w-72 shrink-0 space-y-6 px-5 pt-3 md:block tablet:portrait:hidden">
          <Skeleton className={`h-64 w-full rounded-xl ${PULSE}`} />
          <Skeleton className={`h-24 w-full rounded-xl ${PULSE}`} />
        </div>
        <div className="min-h-0 min-w-0 flex-1 px-2 pb-3 md:pr-4">
          <CalendarGridSkeleton />
        </div>
      </div>
    </div>
  );
}
