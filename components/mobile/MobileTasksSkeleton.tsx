import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PULSE = "bg-muted/60 animate-none motion-safe:animate-pulse";

export default function MobileTasksSkeleton(): JSX.Element {
  return (
    <div role="status" aria-label="Loading tasks" className="mx-auto flex w-full max-w-2xl flex-[1_0_auto] flex-col px-3 pt-4 wide:pt-2">
      <Skeleton className={`mx-2 h-9 w-32 rounded-xl ${PULSE}`} />
      <div className="mt-4 flex flex-col">
        <Skeleton className={`mx-2 mb-1 h-5 w-16 rounded-md ${PULSE}`} />
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex h-16 items-center gap-3 px-3">
            <Skeleton className={`size-6 rounded-md ${PULSE}`} />
            <div className="flex-1 space-y-2">
              <Skeleton className={`h-4 w-3/4 rounded-md ${PULSE}`} />
              <Skeleton className={`h-3 w-1/2 rounded-md ${PULSE}`} />
            </div>
            <Skeleton className={`size-9 rounded-xl ${PULSE}`} />
          </div>
        ))}
      </div>
      <div className="sticky bottom-[calc(var(--phone-tabs)+env(safe-area-inset-bottom))] mt-auto bg-background pt-3 pb-2">
        <Skeleton className={`h-14 rounded-2xl ${PULSE}`} />
      </div>
    </div>
  );
}
