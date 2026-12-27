import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

const PULSE = "animate-none motion-safe:animate-pulse";

/** Table body rows shown until the sessions first load. */
export function SessionRowsSkeleton(): JSX.Element {
  return (
    <>
      {Array.from({ length: 5 }, (_, i) => (
        <TableRow key={i} className="hover:bg-transparent">
          <TableCell colSpan={6}>
            <Skeleton className={`h-6 w-full ${PULSE}`} />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

/** The whole page, before its code has arrived. */
export function FocusTableSkeleton(): JSX.Element {
  return (
    <div className="flex-1" role="status" aria-label="Loading focus sessions">
      <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-4 px-6 py-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className={`h-4 w-28 ${PULSE}`} />
            <Skeleton className={`h-4 w-44 ${PULSE}`} />
          </div>
          <Skeleton className={`h-8 w-28 rounded-md ${PULSE}`} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className={`h-8 w-44 rounded-full ${PULSE}`} />
          <Skeleton className={`h-8 w-20 rounded-full ${PULSE}`} />
          <Skeleton className={`h-8 w-20 rounded-full ${PULSE}`} />
          <Skeleton className={`h-8 w-24 rounded-full ${PULSE}`} />
        </div>
        <div className="space-y-2 rounded-lg border bg-card p-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className={`h-8 w-full rounded-lg ${PULSE}`} />
          ))}
        </div>
        <Skeleton className={`h-8 w-32 rounded-md ${PULSE}`} />
      </div>
    </div>
  );
}
