import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TIMER_CLOCK, TIMER_CONTROLS, TIMER_NOTE, TIMER_PRIMARY, TIMER_SCREEN, TIMER_TARGET, TIMER_TOP } from "./timer-layout";

const PULSE = "bg-muted/60 animate-none motion-safe:animate-pulse";

/** The phone timer before the browser has said what is on the clock. */
export default function MobileTimerSkeleton(): JSX.Element {
  return (
    <div role="status" aria-label="Loading focus timer" className={TIMER_SCREEN}>
      <div className={TIMER_TOP}>
        <Skeleton className={cn("h-14 w-full rounded-2xl", PULSE)} />
      </div>
      <div className={TIMER_CLOCK}>
        <Skeleton className={cn("h-[min(42cqw,60cqh)] w-[85cqw] rounded-2xl", PULSE)} />
      </div>
      <div className={TIMER_CONTROLS}>
        <div className={TIMER_NOTE} />
        <Skeleton className={cn("rounded-2xl", TIMER_TARGET, PULSE)} />
        <Skeleton className={cn(TIMER_PRIMARY, PULSE)} />
        <Skeleton className={cn("h-13 rounded-2xl wide:h-12", PULSE)} />
      </div>
    </div>
  );
}
