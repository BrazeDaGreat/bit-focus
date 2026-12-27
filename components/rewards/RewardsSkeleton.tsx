import { Skeleton } from "@/components/ui/skeleton";

const PULSE = "[&_[data-slot=skeleton]]:animate-none motion-safe:[&_[data-slot=skeleton]]:animate-pulse";

export function BalanceSkeleton() {
  return (
    <section className={`rounded-2xl border bg-card p-5 shadow-xs ${PULSE}`} aria-busy>
      <div className="flex flex-col gap-5 lg:flex-row">
        <div className="flex flex-col gap-2 lg:w-72">
          <Skeleton className="h-3 w-16 rounded-md" />
          <Skeleton className="h-10 w-40 rounded-lg" />
          <Skeleton className="h-3 w-48 rounded-md" />
          <Skeleton className="mt-2 h-10 w-40 rounded-lg" />
        </div>
        <Skeleton className="h-28 flex-1 rounded-xl" />
      </div>
    </section>
  );
}

export function ShopSkeleton() {
  return (
    <div role="status" aria-label="Loading rewards" className={`grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${PULSE}`}>
      <span className="sr-only">Loading rewards…</span>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-xl" />
            <Skeleton className="h-4 w-24 rounded-lg" />
          </div>
          <Skeleton className="mt-4 h-3 w-full rounded-lg" />
          <Skeleton className="mt-2 h-3 w-2/3 rounded-lg" />
          <Skeleton className="mt-8 h-6 w-20 rounded-lg" />
          <Skeleton className="mt-2 h-3 w-28 rounded-lg" />
          <Skeleton className="mt-4 h-10 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export function ReviewSkeleton() {
  return (
    <div className={`grid gap-6 lg:grid-cols-2 ${PULSE}`}>
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-xs">
          <Skeleton className="h-4 w-32 rounded-md" />
          <Skeleton className="h-[180px] w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}
