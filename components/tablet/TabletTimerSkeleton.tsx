import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PULSE = "animate-none motion-safe:animate-pulse";

/** The timer screen's two panes, held until the saved timer is restored. */
export default function TabletTimerSkeleton(): JSX.Element {
  return (
    <div
      role="status"
      aria-label="Loading timer"
      className="flex flex-[1_1_0] gap-4 px-5 pt-5 pb-4 landscape:min-h-[44rem] portrait:min-h-[56rem] portrait:flex-col"
    >
      <Skeleton className={`rounded-3xl landscape:flex-1 portrait:h-[66%] portrait:min-h-[40rem] ${PULSE}`} />
      <Skeleton className={`rounded-2xl portrait:flex-1 landscape:w-[clamp(16rem,34%,24rem)] ${PULSE}`} />
    </div>
  );
}
