"use client";

/** The standard timer's session goal: presets or minutes, in a popover or drawer. */

import { useState, type JSX } from "react";
import { FaBullseye } from "react-icons/fa6";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GOAL_MAX_MINUTES, GOAL_MIN_MINUTES, GOAL_PRESETS, useFocusGoal } from "@/hooks/useFocusGoal";
import { useIsMobile } from "@/hooks/useIsMobile";
import { humanMinutes } from "@/lib/timerRing";
import { cn } from "@/lib/utils";
import { DOCK_BUTTON_BASE, DOCK_BUTTON_ENTER, DOCK_SLOT_BUTTON } from "./dock";

export default function GoalPill({ className }: { className?: string }): JSX.Element {
  const goalMinutes = useFocusGoal((s) => s.goalMinutes);
  const setGoal = useFocusGoal((s) => s.setGoal);
  const clearGoal = useFocusGoal((s) => s.clearGoal);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const isMobile = useIsMobile();

  const applyCustom = () => {
    const value = Number(custom);
    if (!Number.isFinite(value)) return;
    setGoal(value);
    setCustom("");
    setOpen(false);
  };

  const trigger = (
    <button
      className={cn(
        DOCK_BUTTON_BASE,
        DOCK_SLOT_BUTTON,
        DOCK_BUTTON_ENTER,
        "col-start-1 w-[5.25rem] max-w-full justify-self-end",
        goalMinutes
          ? "bg-primary/12 text-foreground hover:bg-primary/20"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        className
      )}
      title="Session goal"
    >
      <FaBullseye className={cn("size-3.5", goalMinutes && "text-primary")} />
      {goalMinutes ? humanMinutes(goalMinutes) : "Goal"}
    </button>
  );

  const content = (
    <div className="flex flex-col gap-4 md:gap-3">
      <div className="grid grid-cols-3 gap-2 md:flex md:flex-wrap md:gap-1.5">
        {GOAL_PRESETS.map((preset) => (
          <button
            type="button"
            key={preset}
            onClick={() => {
              setGoal(preset);
              setOpen(false);
            }}
            className={cn(
              "min-h-12 touch-manipulation rounded-xl px-3 text-sm font-medium transition-[background-color,color,transform] active:scale-95 motion-reduce:transition-none md:min-h-0 md:rounded-lg md:px-2.5 md:py-1.5 md:text-xs",
              goalMinutes === preset
                ? "bg-primary/15 text-primary"
                : "bg-muted/60 text-muted-foreground hover:text-foreground"
            )}
          >
            {humanMinutes(preset)}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <Input
          type="number"
          inputMode="numeric"
          min={GOAL_MIN_MINUTES}
          max={GOAL_MAX_MINUTES}
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && applyCustom()}
          placeholder="Minutes"
          aria-label="Custom goal in minutes"
          className="h-12 rounded-xl text-base md:h-8 md:rounded-md md:text-xs"
        />
        <Button
          size="sm"
          onClick={applyCustom}
          disabled={!custom.trim()}
          className="h-12 shrink-0 rounded-full px-5 md:h-8 md:rounded-md md:px-3"
        >
          Set
        </Button>
      </div>

      {goalMinutes && (
        <button
          type="button"
          onClick={() => {
            clearGoal();
            setOpen(false);
          }}
          className="min-h-12 touch-manipulation rounded-xl px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:min-h-0 md:rounded-none md:px-0 md:text-xs md:hover:bg-transparent"
        >
          Remove goal
        </button>
      )}
    </div>
  );

  if (isMobile) {
    return (
      <MobileDrawer
        open={open}
        onOpenChange={setOpen}
        trigger={trigger}
        title="Session goal"
        description="The timer keeps running past your target; the ring changes colour when you reach it."
      >
        {content}
      </MobileDrawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-64 rounded-xl p-3">
        {content}
      </PopoverContent>
    </Popover>
  );
}
