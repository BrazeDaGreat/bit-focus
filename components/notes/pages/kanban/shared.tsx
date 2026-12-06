/**
 * Notes - Kanban Shared UI
 *
 * Small pieces the board, its columns, cards, and the card panel share: the
 * page-color dots, the menu that opens at a point (right-click, long-press,
 * Menu key, or a "more" button), long-press detection for touch, and day
 * formatting for due dates.
 *
 * @fileoverview Kanban colors, point menu, and touch helpers.
 * @since v0.25.4
 */
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PAGE_COLORS, todayDay, type PageColor } from "@/lib/note-pages/registry";
import { cn } from "@/lib/utils";

/** Fixed hues that read on light and dark grounds alike (no `dark:` pairs). */
export const COLOR_DOT: Record<PageColor, string> = {
  default: "bg-muted-foreground/35",
  gray: "bg-muted-foreground",
  red: "bg-red-600",
  orange: "bg-orange-600",
  yellow: "bg-amber-500",
  green: "bg-emerald-600",
  blue: "bg-blue-600",
  purple: "bg-violet-600",
  pink: "bg-pink-600",
};

export const COLOR_LABEL: Record<PageColor, string> = {
  default: "No color", gray: "Gray", red: "Red", orange: "Orange", yellow: "Yellow",
  green: "Green", blue: "Blue", purple: "Purple", pink: "Pink",
};

export const COLORS = PAGE_COLORS;

export function ColorDot({ color, className }: { color?: PageColor; className?: string }) {
  return <span aria-hidden className={cn("size-2 shrink-0 rounded-full", COLOR_DOT[color ?? "default"], className)} />;
}

/** `default` is stored as "no color" so bodies stay small. */
export const storedColor = (color: PageColor): PageColor | undefined => color === "default" ? undefined : color;

export function dayDate(day: string): Date {
  return new Date(`${day}T00:00:00`);
}

/** "Today", "Tomorrow", "Dec 6", or "Dec 6, 2027" outside this year. */
export function describeDue(day: string): string {
  const today = todayDay();
  if (day === today) return "Today";
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  if (day === todayDay(tomorrow)) return "Tomorrow";
  const date = dayDate(day);
  return format(date, date.getFullYear() === new Date().getFullYear() ? "MMM d" : "MMM d, yyyy");
}

export const isOverdue = (day: string | undefined, done?: boolean) => !!day && !done && day < todayDay();

export interface MenuPoint { x: number; y: number }

/**
 * A dropdown anchored at a screen point. The invisible trigger is portalled so
 * transformed or clipped ancestors can't move it.
 */
export function PointMenu({ point, label, onClose, onCloseAutoFocus, children }: {
  point: MenuPoint | null;
  label: string;
  onClose: () => void;
  /** Return focus where it belongs; the menu never does it on its own. */
  onCloseAutoFocus: () => void;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return <DropdownMenu open={!!point} modal={false} onOpenChange={(open) => { if (!open) onClose(); }}>
    {createPortal(
      <DropdownMenuTrigger tabIndex={-1} aria-hidden className="pointer-events-none fixed size-px opacity-0"
        style={{ left: point?.x ?? 0, top: point?.y ?? 0 }} />,
      document.body,
    )}
    <DropdownMenuContent align="start" sideOffset={2} collisionPadding={12} aria-label={label}
      className="min-w-52 max-w-[calc(100vw-24px)] rounded-xl shadow-xs"
      onContextMenu={(event) => event.preventDefault()}
      onCloseAutoFocus={(event) => { event.preventDefault(); onCloseAutoFocus(); }}>
      {children}
    </DropdownMenuContent>
  </DropdownMenu>;
}

/** Where to open a menu for a focused or clicked element: below its left edge. */
export function pointBelow(element: Element): MenuPoint {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + 12, y: rect.bottom };
}

/**
 * Touch long-press. Spread the returned handlers on the element; a press that
 * fired swallows the click that follows it.
 */
export function useLongPress(onLongPress: (point: MenuPoint, target: EventTarget | null) => void, enabled = true) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<MenuPoint | null>(null);
  const fired = useRef(false);
  const callback = useRef(onLongPress);
  callback.current = onLongPress;
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; start.current = null; };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return {
    onPointerDown: (event: React.PointerEvent) => {
      if (!enabled || event.pointerType !== "touch") return;
      fired.current = false;
      const point = { x: event.clientX, y: event.clientY };
      const target = event.target;
      clear();
      start.current = point;
      timer.current = setTimeout(() => { fired.current = true; timer.current = null; callback.current(point, target); }, 500);
    },
    onPointerMove: (event: React.PointerEvent) => {
      if (start.current && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > 8) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onClickCapture: (event: React.MouseEvent) => {
      if (!fired.current) return;
      fired.current = false; event.preventDefault(); event.stopPropagation();
    },
  };
}

/** True on devices with a mouse or pen, where native drag and drop works well. */
export function useFinePointer(): boolean {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(pointer: fine)");
    const update = () => setFine(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return fine;
}

export const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
