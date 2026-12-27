import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PULSE = "bg-muted/60 animate-none motion-safe:animate-pulse";

export default function MobileTasksSkeleton(): JSX.Element {
  return (
    <div role="status" aria-label="Loading tasks" className="mx-auto w-full max-w-2xl flex-1 px-3 pt-4">
      <Skeleton className={`mx-2 h-9 w-32 rounded-xl ${PULSE}`} />
      <div className="mt-6 flex flex-col gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className={`h-16 rounded-2xl ${PULSE}`} />
        ))}
      </div>
    </div>
  );
}
