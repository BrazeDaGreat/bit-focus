/**
 * Touch Navigation
 *
 * Where each destination lives on a phone and on a tablet: their tabs, and the
 * pages each lists under More.
 *
 * @fileoverview Phone and tablet tabs, and More entries
 */

import {
  CalendarDays,
  ChartColumn,
  FileText,
  Gem,
  History,
  ListChecks,
  Menu,
  Newspaper,
  Settings,
  Sparkles,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { FeatureKey } from "@/hooks/useConfig";

export interface TouchNavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  feature?: FeatureKey;
}

/** Home and Focus are the same screen on phones and tablets. */
export const isTimerPath = (pathname: string) => pathname === "/" || pathname === "/focus";
export const isTasksPath = (pathname: string) => pathname === "/projects" || pathname.startsWith("/projects/");

export const PHONE_TABS: TouchNavItem[] = [
  { title: "Timer", url: "/", icon: Timer },
  { title: "Tasks", url: "/projects", icon: ListChecks, feature: "projects" },
  { title: "More", url: "/more", icon: Menu },
];

/** A tablet has room for the pages a phone keeps under More. */
export const TABLET_TABS: TouchNavItem[] = [
  { title: "Timer", url: "/", icon: Timer },
  { title: "Tasks", url: "/projects", icon: ListChecks, feature: "projects" },
  { title: "Calendar", url: "/calendar", icon: CalendarDays, feature: "calendar" },
  { title: "Notes", url: "/notes", icon: FileText, feature: "notes" },
  { title: "Stats", url: "/stats", icon: ChartColumn },
  { title: "More", url: "/more", icon: Menu },
];

export const MORE_PAGES: TouchNavItem[] = [
  { title: "Calendar", url: "/calendar", icon: CalendarDays, feature: "calendar" },
  { title: "Notes", url: "/notes", icon: FileText, feature: "notes" },
  { title: "AI chat", url: "/ai", icon: Sparkles, feature: "aiChat" },
  { title: "Rewards", url: "/rewards", icon: Gem, feature: "rewards" },
  { title: "History", url: "/focus-table", icon: History },
];

export const MORE_APP: TouchNavItem[] = [
  { title: "Settings", url: "/settings", icon: Settings },
  { title: "What's new", url: "/changelog", icon: Newspaper },
];

/** What is left for a tablet's More once its tabs are taken out. */
export const TABLET_MORE_PAGES = MORE_PAGES.filter((page) => !TABLET_TABS.some((tab) => tab.url === page.url));

const isUnder = (pathname: string, url: string) => pathname === url || pathname.startsWith(`${url}/`);

/** The tablet tab a path belongs to; anything without its own is under More. */
export function tabletTabOf(pathname: string): string {
  if (isTimerPath(pathname)) return "/";
  return TABLET_TABS.find((tab) => tab.url !== "/" && isUnder(pathname, tab.url))?.url ?? "/more";
}
