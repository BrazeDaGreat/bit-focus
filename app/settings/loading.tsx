import { Skeleton } from "@/components/ui/skeleton";

/** The settings page's shape: section index, then the open section's panel. */
export default function SettingsLoading() {
  return (
    <div role="status" aria-label="Loading settings" className="mx-auto w-full max-w-screen-lg flex-1 px-4 py-6 sm:px-6 sm:py-8 phone:px-4 phone:pt-0 phone:pb-4">
      <div className="-mx-4 mb-4 flex gap-1.5 overflow-hidden px-4 lg:hidden phone:mb-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-20 shrink-0 rounded-lg phone:h-12 phone:rounded-xl" />
        ))}
      </div>
      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="hidden flex-col gap-0.5 self-start lg:flex">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-[3.25rem] w-full rounded-lg" />
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-6 self-start rounded-2xl border bg-card p-4 shadow-xs sm:p-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-4 w-full max-w-sm" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-56 w-full rounded-xl sm:h-36" />
            <Skeleton className="h-9 w-28 self-end rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
