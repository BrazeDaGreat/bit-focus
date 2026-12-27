import { Skeleton } from "@/components/ui/skeleton";
import { BalanceSkeleton, ReviewSkeleton, ShopSkeleton } from "@/components/rewards/RewardsSkeleton";

export default function RewardsLoading() {
  return (
    <div className="mx-auto w-full max-w-screen-xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-6">
        <BalanceSkeleton />
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2 [&_[data-slot=skeleton]]:animate-none motion-safe:[&_[data-slot=skeleton]]:animate-pulse">
            <Skeleton className="h-10 min-w-40 flex-1 rounded-lg sm:max-w-64" />
            <Skeleton className="ml-auto h-10 w-28 rounded-lg" />
          </div>
          <ShopSkeleton />
        </div>
      </div>
      <div className="mb-4 mt-10 flex items-center gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Review
        </h2>
        <div className="h-px flex-1 bg-border" />
      </div>
      <ReviewSkeleton />
    </div>
  );
}
