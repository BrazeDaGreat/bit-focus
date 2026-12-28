/**
 * Tablet Navigation
 *
 * A bar along the bottom when the tablet is upright, a rail down the left when
 * it is on its side: the edge your hands are already holding. Away from the
 * timer, its tab shows the running clock. While focus runs on the timer screen
 * the highlight goes, so navigation stops asking for attention but still works.
 *
 * @fileoverview Primary navigation for the tablet interface
 */

"use client";

import type { JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TabClock, useRememberTask } from "@/components/mobile/TabClock";
import { TABLET_TABS, tabletTabOf } from "@/components/mobile/nav";
import { useConfig } from "@/hooks/useConfig";
import { usePomoStatus } from "@/hooks/PomoContext";
import { cn } from "@/lib/utils";

export default function TabletNav(): JSX.Element {
  const pathname = usePathname();
  const features = useConfig((s) => s.featureToggles);
  const { state } = usePomoStatus();
  useRememberTask();

  const current = tabletTabOf(pathname);
  const onTimer = current === "/";
  const live = !onTimer && (state.isRunning || state.hasElapsed);
  const quiet = onTimer && state.isRunning;
  const tabs = TABLET_TABS.filter((tab) => !tab.feature || features[tab.feature]);

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "fixed z-30 bg-background",
        "portrait:inset-x-0 portrait:bottom-0 portrait:pb-[env(safe-area-inset-bottom)]",
        "landscape:inset-y-0 landscape:left-0 landscape:overflow-y-auto landscape:pt-[env(safe-area-inset-top)] landscape:pl-[env(safe-area-inset-left)] landscape:[scrollbar-width:none]"
      )}
    >
      <ul
        className={cn(
          "flex",
          "portrait:mx-auto portrait:h-(--tablet-bar) portrait:max-w-3xl portrait:px-3",
          "landscape:min-h-full landscape:w-(--tablet-rail) landscape:flex-col landscape:justify-center landscape:gap-1 landscape:py-3"
        )}
      >
        {tabs.map(({ title, url, icon: Icon }) => {
          const active = current === url;
          return (
            <li key={url} className="min-w-0 portrait:flex-1">
              <Link
                href={url}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-full touch-manipulation flex-col items-center justify-center gap-1.5 text-sm leading-none outline-none landscape:h-19",
                  active && !quiet ? "font-semibold text-foreground" : "font-medium text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-16 place-items-center rounded-full transition-colors duration-150 group-hover:bg-muted/60 group-active:bg-muted group-focus-visible:ring-2 group-focus-visible:ring-ring",
                    active && !quiet && "bg-primary/12 text-primary group-hover:bg-primary/12"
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
