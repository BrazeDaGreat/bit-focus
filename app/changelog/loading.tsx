import { Skeleton } from "@/components/ui/skeleton";

export default function ChangelogLoading() {
  return (
    <div
      className="mx-auto w-full max-w-screen-xl flex-1 px-4 py-6 sm:px-6 sm:py-8"
      role="status"
      aria-label="Loading changelog"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-1.5 h-9 w-48 sm:h-10" />
          <Skeleton className="mt-2 h-6 w-full max-w-xl sm:w-[28rem]" />
        </div>
        <Skeleton className="h-[52px] w-full rounded-xl sm:w-32" />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="order-2 min-w-0 lg:order-1">
          <Skeleton className="h-72 rounded-2xl" />
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <Skeleton className="h-[28rem] rounded-2xl" />
          <div className="mt-10 grid gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-24 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
