/**
 * Phone Tabs
 *
 * Bottom navigation on phones: Timer, Tasks, More. Away from the timer, its tab
 * shows the running clock. While focus runs on the timer screen the bar loses
 * its fill and highlight, so it stops asking for attention but still works.
 *
 * @fileoverview Bottom tab bar for the phone interface
 */

"use client";

import { useEffect, type JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConfig } from "@/hooks/useConfig";
import { useFocusPick } from "@/hooks/useFocusPick";
import { displaySeconds, usePomo, usePomoStatus } from "@/hooks/PomoContext";
import { cn, formatClock } from "@/lib/utils";
import { PHONE_TABS, isTasksPath, isTimerPath } from "./nav";

/** The only part of the bar that re-renders every second. */
function TabClock(): JSX.Element {
  const { state } = usePomo();
  return <>{formatClock(displaySeconds(state))}</>;
}

/** Whatever starts a session, the timer screen goes on pointing at its task. */
function useRememberTask(): void {
  const { state } = usePomoStatus();
  const setPick = useFocusPick((s) => s.setPick);
  const onClock = state.isRunning || state.hasElapsed || (state.mode === "pomodoro" && state.phase === "break");
  const task = state.task ?? null;
  useEffect(() => {
    if (onClock) setPick(task);
  }, [onClock, task, setPick]);
}

export default function PhoneTabs(): JSX.Element {
  const pathname = usePathname();
  const features = useConfig((s) => s.featureToggles);
  const { state } = usePomoStatus();
  useRememberTask();

  const onTimer = isTimerPath(pathname);
  const current = onTimer ? "/" : isTasksPath(pathname) ? "/projects" : "/more";
  const live = !onTimer && (state.isRunning || state.hasElapsed);
  const quiet = onTimer && state.isRunning;
  const tabs = PHONE_TABS.filter((tab) => !tab.feature || features[tab.feature]);

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)]",
        // The timer never scrolls under the bar, and its fill level runs behind it.
        !onTimer && "bg-background"
      )}
    >
      <ul className="mx-auto flex h-(--phone-tabs) max-w-lg px-2">
        {tabs.map(({ title, url, icon: Icon }) => {
          const active = current === url;
          return (
            <li key={url} className="min-w-0 flex-1">
              <Link
                href={url}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-full touch-manipulation flex-col items-center justify-center gap-1 text-sm leading-none outline-none wide:flex-row wide:gap-2",
                  active && !quiet ? "font-semibold text-foreground" : "font-medium text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "grid h-8 w-16 place-items-center rounded-full transition-colors duration-150 group-active:bg-muted group-focus-visible:ring-2 group-focus-visible:ring-ring wide:w-12",
                    active && !quiet && "bg-primary/12 text-primary"
                  )}
                >
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                {url === "/" && live ? (
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    <span className="sr-only">Timer </span>
                    <TabClock />
                  </span>
                ) : (
                  title
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
