"use client";

/** Recent sessions, history graph and manual entry, shared by the desktop and tablet timers. */

import { Suspense, lazy, useMemo, useState, type JSX } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { format, isToday, isValid, isYesterday } from "date-fns";
import { FaTrash } from "react-icons/fa";
import { FaArrowRightLong, FaChartBar, FaClockRotateLeft, FaEllipsis, FaPlus } from "react-icons/fa6";
import LoadError from "@/components/LoadError";
import TagBadge from "@/components/TagBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ResponsiveDialog } from "@/components/ui/mobile-drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useFocus, type FocusSession } from "@/hooks/useFocus";
import { deleteSessionsWithUndo } from "@/lib/focusUndo";
import { calculateTime, cn, formatTimeNew } from "@/lib/utils";
import { EditFocusSession } from "./EditFocusSection";

const loadGraph = () => import("./Graph");
const Graph = dynamic(loadGraph, {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading focus history" className="h-[40rem] w-full rounded-xl animate-none motion-safe:animate-pulse" />,
});
const loadManualSession = () => import("./ManualSession");
const ManualSessionDialog = lazy(loadManualSession);

/** How many sessions the page keeps on screen before sending you to the table. */
const RECENT_SESSION_COUNT = 5;
const SESSION_ACTION_BUTTON =
  "h-10 rounded-lg px-2 text-xs text-muted-foreground has-[>svg]:px-2";

export default function FocusSessionActions({
  buttonClassName,
}: {
  /** Larger targets for a finger. */
  buttonClassName?: string;
}) {
  const actionClass = cn(SESSION_ACTION_BUTTON, buttonClassName);
  return (
    <div
      role="group"
      aria-label="Focus sessions"
      className="flex flex-wrap justify-center gap-x-1"
    >
      <ResponsiveDialog
        title="Recent sessions"
        contentClassName="max-h-[90dvh]"
        dialogContentClassName="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
        trigger={
          <Button variant="ghost" size="sm" className={actionClass}>
            <FaClockRotateLeft className="size-3.5" aria-hidden="true" />
            Recent sessions
          </Button>
        }
      >
        <RecentSessions />
      </ResponsiveDialog>
      <ResponsiveDialog
        title="Focus history"
        description="See a summary of your focus time across days, weeks, and months."
        contentClassName="max-h-[94dvh]"
        dialogContentClassName="max-h-[85vh] overflow-auto no-scroll-wheel"
        trigger={
          <Button
            variant="ghost"
            size="sm"
            className={actionClass}
            onPointerEnter={() => void loadGraph()}
            onFocus={() => void loadGraph()}
          >
            <FaChartBar className="size-3.5" aria-hidden="true" />
            Details
          </Button>
        }
      >
        <Graph />
      </ResponsiveDialog>
      <AddManualAction className={actionClass} />
    </div>
  );
}

/** The dialog's code loads on first use; once opened it stays mounted. */
function AddManualAction({ className }: { className: string }) {
  const [opened, setOpened] = useState(false);
  const button = (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      onClick={() => setOpened(true)}
      onPointerEnter={() => void loadManualSession()}
      onFocus={() => void loadManualSession()}
    >
      <FaPlus className="size-3.5" aria-hidden="true" />
      Add manual
    </Button>
  );

  if (!opened) return button;
  return (
    <Suspense fallback={button}>
      <ManualSessionDialog trigger={button} defaultOpen />
    </Suspense>
  );
}

function RecentSessions(): JSX.Element {
  const router = useRouter();
  const sessions = useFocus((s) => s.focusSessions);
  const loading = useFocus((s) => s.loadingFocusSessions);
  const loadError = useFocus((s) => s.loadError);

  const recent = useMemo(
    () =>
      [...sessions]
        .sort(
          (a, b) =>
            new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
        )
        .slice(0, RECENT_SESSION_COUNT),
    [sessions]
  );

  if (loading) {
    return <Skeleton aria-label="Loading recent sessions" className="h-64 w-full rounded-2xl animate-none motion-safe:animate-pulse" />;
  }
  if (loadError && sessions.length === 0) {
    return <LoadError what="your focus sessions" retry={useFocus.getState().loadFocusSessions} />;
  }

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {sessions.length === 0
              ? "Nothing tracked yet"
              : `Last ${Math.min(RECENT_SESSION_COUNT, sessions.length)} of ${
                  sessions.length
                }`}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 rounded-lg text-xs"
          onClick={() => router.push("/focus-table")}
        >
          All sessions
          <FaArrowRightLong className="size-2.5" />
        </Button>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-xl bg-muted/40 px-4 py-6">
          <p className="text-sm font-medium">No sessions yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Start the timer or use Add manual to log a session you tracked elsewhere.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-0.5">
          {recent.map((session) => (
            <SessionRow key={session.id} session={session} />
          ))}
        </div>
      )}
    </div>
  );
}

function SessionRow({ session }: { session: FocusSession }): JSX.Element {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const duration = calculateTime(session.startTime, session.endTime);
  const durationText = formatTimeNew(duration, "H:M:S", "text");

  const startedAt = new Date(session.startTime);
  const started = (pattern: string) =>
    isValid(startedAt) ? format(startedAt, pattern) : "Invalid Date";
  const dayLabel = isToday(startedAt)
    ? "Today"
    : isYesterday(startedAt)
    ? "Yesterday"
    : started("MMM d");

  return (
    <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50">
      <div className="flex w-24 shrink-0 flex-col">
        <span className="font-mono text-sm tabular-nums">
          {started("h:mm a")}
        </span>
        <span className="text-[11px] text-muted-foreground">{dayLabel}</span>
      </div>

      <div className="min-w-0">
        <TagBadge tag={session.tag} />
      </div>

      <span className="shrink-0 font-mono text-sm font-medium tabular-nums">
        {durationText}
      </span>

      <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
        <DropdownMenuTrigger asChild>
          <button
            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="Session actions"
            aria-label="Session actions"
          >
            <FaEllipsis className="size-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="rounded-xl">
          <DropdownMenuLabel className="font-mono text-xs text-muted-foreground">
            {started("MMM d, yyyy")}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <EditFocusSession item={session} setIsDropdownOpen={setDropdownOpen} />
          <DropdownMenuItem
            onClick={() => void deleteSessionsWithUndo([session.id!])}
            className="gap-2 rounded-lg text-destructive focus:text-destructive"
          >
            <FaTrash className="size-3" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
