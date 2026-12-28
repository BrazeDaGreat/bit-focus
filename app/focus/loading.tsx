import { Skeleton } from "@/components/ui/skeleton";
import ScreenSwitch from "@/components/ScreenSwitch";
import MobileTimerSkeleton from "@/components/mobile/MobileTimerSkeleton";
import TabletTimerSkeleton from "@/components/tablet/TabletTimerSkeleton";

const PULSE = "animate-none motion-safe:animate-pulse";

export default function FocusLoading() {
  return (
    <ScreenSwitch phone={<MobileTimerSkeleton />} tablet={<TabletTimerSkeleton />}>
      <FocusStageLoading />
    </ScreenSwitch>
  );
}

/** The timer stage and dock, at the sizes the page draws them. */
function FocusStageLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col" role="status" aria-label="Loading focus timer">
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4 py-4">
          <Skeleton className={`aspect-square w-[clamp(9rem,35dvh,14.75rem)] max-w-full shrink-0 rounded-full md:w-[clamp(9rem,40dvh,18.75rem)] ${PULSE}`} />
          <div className="flex min-h-16 w-full max-w-md shrink-0 items-center justify-center">
            <Skeleton className={`h-12 w-full rounded-xl ${PULSE}`} />
          </div>
          <div className="flex flex-wrap justify-center gap-1">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className={`h-10 w-28 rounded-lg ${PULSE}`} />
            ))}
          </div>
          <div className="h-8" />
        </div>
      </div>
      <div className="@container w-full shrink-0 border-y bg-card/80">
        <div className="mx-auto grid w-full max-w-screen-xl items-center gap-2 px-3 py-2.5 sm:px-4 @xl:grid-cols-[minmax(0,1fr)_auto] @5xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Skeleton className={`h-10 w-80 max-w-full justify-self-center rounded-lg @xl:col-start-1 @xl:row-start-1 @xl:justify-self-start ${PULSE}`} />
          <Skeleton className={`h-10 w-full max-w-[30rem] justify-self-center rounded-lg @xl:col-span-2 @xl:row-start-2 @5xl:col-span-1 @5xl:col-start-2 @5xl:row-start-1 @5xl:w-[30rem] ${PULSE}`} />
          <Skeleton className={`h-10 w-36 justify-self-center rounded-lg @xl:col-start-2 @xl:row-start-1 @xl:justify-self-end @5xl:col-start-3 ${PULSE}`} />
        </div>
      </div>
    </div>
  );
}
