/**
 * Phone Navigation
 *
 * Where each destination lives on a phone: three tabs, and the pages listed
 * under More.
 *
 * @fileoverview Phone tabs and More entries
 */

import {
  CalendarDays,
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

export interface PhoneNavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  feature?: FeatureKey;
}

/** Home and Focus are the same screen on a phone. */
export const isTimerPath = (pathname: string) => pathname === "/" || pathname === "/focus";
export const isTasksPath = (pathname: string) => pathname === "/projects" || pathname.startsWith("/projects/");

export const PHONE_TABS: PhoneNavItem[] = [
  { title: "Timer", url: "/", icon: Timer },
  { title: "Tasks", url: "/projects", icon: ListChecks, feature: "projects" },
  { title: "More", url: "/more", icon: Menu },
];

export const MORE_PAGES: PhoneNavItem[] = [
  { title: "Calendar", url: "/calendar", icon: CalendarDays, feature: "calendar" },
  { title: "Notes", url: "/notes", icon: FileText, feature: "notes" },
  { title: "AI chat", url: "/ai", icon: Sparkles, feature: "aiChat" },
  { title: "Rewards", url: "/rewards", icon: Gem, feature: "rewards" },
  { title: "History", url: "/focus-table", icon: History },
];

export const MORE_APP: PhoneNavItem[] = [
  { title: "Settings", url: "/settings", icon: Settings },
  { title: "What's new", url: "/changelog", icon: Newspaper },
];
