/**
 * Focus Target Row
 *
 * What the timer is for, in one large row above Start: tick the task off on
 * the left, tap the rest to choose something else. It loses its fill while
 * focus runs, and is only a label on a break.
 *
 * @fileoverview Task or tag row on the phone timer
 */

"use client";

import { useState, type JSX } from "react";
import dynamic from "next/dynamic";
import { ChevronsUpDown } from "lucide-react";
import { usePomoStatus } from "@/hooks/PomoContext";
import { useConfig } from "@/hooks/useConfig";
import { useTag } from "@/hooks/useTag";
import { cn, getTagColor } from "@/lib/utils";
import TaskTick from "./TaskTick";
import { TIMER_TARGET } from "./timer-layout";
import type { useFocusTarget } from "./useFocusTarget";

const loadPicker = () => import("./FocusPicker");
const FocusPicker = dynamic(loadPicker, { ssr: false });

export type FocusTarget = ReturnType<typeof useFocusTarget>;

export default function FocusTargetRow({ target }: { target: FocusTarget }): JSX.Element {
  const { state } = usePomoStatus();
  const savedTags = useTag((s) => s.savedTags);
  const tasksOn = useConfig((s) => s.featureToggles.projects);
  // Undefined until first opened; the drawer then stays mounted for its close animation.
  const [open, setOpen] = useState<boolean>();
  const { task, row, title, tag, onBreak } = target;
  const done = !!row?.completedAt;

  const lead = title ?? (tag || (tasksOn ? "Choose a task" : "Choose a tag"));
  const detail = onBreak ? "Up next" : title ? tag : tag ? (tasksOn ? "Tap to choose a task" : "Tag") : null;
  const text = (
    <>
      <span
        className={cn(
          "line-clamp-2 text-lg leading-snug font-medium break-words wide:line-clamp-1",
          !title && !tag && "text-muted-foreground",
          done && "text-muted-foreground line-through"
        )}
      >
        {lead}
      </span>
      {detail && (
        <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          {title && !onBreak && (
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: getTagColor(savedTags, tag)[0] }} aria-hidden="true" />
          )}
          <span className="truncate">{detail}</span>
        </span>
      )}
    </>
  );

  if (onBreak) {
    return title || tag ? (
      <div className={cn("flex min-w-0 flex-col-reverse items-center justify-center text-center", TIMER_TARGET)}>{text}</div>
    ) : (
      <div className={TIMER_TARGET} />
    );
  }

  return (
    <div
      className={cn(
        "flex items-center rounded-2xl motion-safe:transition-colors motion-safe:duration-500",
        TIMER_TARGET,
        !state.isRunning && "bg-muted/60"
      )}
    >
      {task && row ? (
        <div className="pl-2">
          <TaskTick task={row} />
        </div>
      ) : (
        tag && (
          <span className="grid w-12 shrink-0 place-items-center pl-2" aria-hidden="true">
            <span className="size-3 rounded-full" style={{ backgroundColor: getTagColor(savedTags, tag)[0] }} />
          </span>
        )
      )}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={!!open}
        onPointerEnter={() => void loadPicker().catch(() => {})}
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-full min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-2xl pr-4 text-left focus-visible:outline-2 focus-visible:outline-primary",
          task || tag ? "pl-2" : "pl-5"
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">{text}</span>
        <ChevronsUpDown className={cn("size-5 shrink-0 text-muted-foreground", state.isRunning && "opacity-50")} aria-hidden="true" />
      </button>
      {open !== undefined && <FocusPicker target={target} open={open} onOpenChange={setOpen} />}
    </div>
  );
}
