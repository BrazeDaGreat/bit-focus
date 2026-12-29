/**
 * AI Chat - Empty and Loading States
 *
 * What the page shows before a conversation is open. Kept apart from the thread
 * so the thread itself can load on demand.
 *
 * @fileoverview AI page empty state and skeletons.
 */

import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Settings, Sparkles } from "lucide-react";

const PULSE =
  "[&_[data-slot=skeleton]]:animate-none motion-safe:[&_[data-slot=skeleton]]:animate-pulse";

export function EmptyThread({
  configured,
  onNew,
  onOpenSettings,
}: {
  configured: boolean;
  onNew: () => void;
  onOpenSettings: () => void;
}): JSX.Element {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 text-center shadow-xs">
        <div className="mx-auto grid size-11 place-items-center rounded-xl bg-primary/12">
          <Sparkles className="size-5 text-primary" />
        </div>
        <h2 className="mt-4 text-base font-semibold tracking-tight">
          {configured ? "Ask about your focus" : "Set up AI"}
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {configured
            ? "The assistant can read your sessions, projects, and timer, and can act on them with your approval."
            : "Add an OpenAI-compatible endpoint and key, then choose a default model in AI settings."}
        </p>
        <Button
          onClick={configured ? onNew : onOpenSettings}
          className="mt-5 h-10 gap-2 rounded-xl"
        >
          {configured ? (
            <>
              <Plus className="size-3.5" /> New chat
            </>
          ) : (
            <>
              <Settings className="size-3.5" /> Open settings
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

/** The empty state's card, before the settings say which one it is. */
export function EmptyThreadSkeleton(): JSX.Element {
  return (
    <div className={`flex flex-1 items-center justify-center p-6 ${PULSE}`}>
      <div className="flex w-full max-w-md flex-col items-center rounded-2xl border bg-card p-6 shadow-xs">
        <Skeleton className="size-11 rounded-xl" />
        <Skeleton className="mt-4 h-5 w-44" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-3/4" />
        <Skeleton className="mt-5 h-10 w-32 rounded-xl" />
      </div>
    </div>
  );
}

export function ThreadSkeleton(): JSX.Element {
  return (
    <div className={`flex min-h-0 flex-1 flex-col ${PULSE}`}>
      <div className="flex justify-end px-4 pt-2"><Skeleton className="h-9 w-28 rounded-lg" /></div>
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6">
        <Skeleton className="ml-auto h-16 w-2/3 rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
      </div>
      <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2"><Skeleton className="mx-auto h-28 w-full max-w-3xl rounded-2xl" /></div>
    </div>
  );
}

export function ChatListSkeleton(): JSX.Element {
  return (
    <div className={`flex flex-col gap-1.5 px-1 ${PULSE}`}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-9 w-full rounded-lg" />
      ))}
    </div>
  );
}

/** The whole page: history rail, the phone top bar, and the empty card. */
export function AIPageSkeleton(): JSX.Element {
  return (
    <div aria-label="Loading AI chat" className={`flex min-h-0 flex-1 overflow-hidden ${PULSE}`}>
      <div className="hidden w-64 shrink-0 flex-col gap-2 border-r bg-sidebar/40 p-3 lg:flex">
        <Skeleton className="h-9 w-full rounded-lg" />
        <Skeleton className="h-9 w-full rounded-lg" />
        <ChatListSkeleton />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-1 border-b px-2 lg:hidden">
          <Skeleton className="h-6 w-32 rounded-lg" />
          <Skeleton className="ml-auto size-9 rounded-lg" />
          <Skeleton className="size-9 rounded-lg" />
        </div>
        <EmptyThreadSkeleton />
      </div>
    </div>
  );
}
