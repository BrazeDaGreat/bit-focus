/**
 * Ambience Sheet
 *
 * The ambient sounds, sized for a finger: tap a sound to add it to the mix,
 * then set its volume in the same row. They keep playing when this closes.
 *
 * @fileoverview Ambient sound mixer for phones and tablets
 */

"use client";

import type { JSX } from "react";
import { Pause, Play } from "lucide-react";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { useAmbience } from "@/hooks/useAmbience";
import { AMBIENCES } from "@/lib/ambiences";
import { cn } from "@/lib/utils";

export default function AmbienceSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}): JSX.Element {
  const tracks = useAmbience((s) => s.tracks);
  const isPaused = useAmbience((s) => s.isPaused);
  const togglePlayback = useAmbience((s) => s.togglePlayback);
  const toggle = useAmbience((s) => s.toggle);
  const setVolume = useAmbience((s) => s.setVolume);
  const active = Object.values(tracks).filter((track) => track.enabled).length;

  return (
    <MobileDrawer open={open} onOpenChange={onOpenChange} title="Ambient sounds" contentClassName="mx-auto max-w-3xl">
      <ul className="grid grid-cols-2 gap-2">
        {AMBIENCES.map(({ id, label, icon: Icon }) => {
          const on = !!tracks[id]?.enabled;
          return (
            <li key={id} className={cn("flex h-14 items-center rounded-xl transition-colors duration-150", on ? "bg-primary/12" : "bg-muted/40")}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={label}
                onClick={() => toggle(id)}
                className={cn(
                  "flex h-full min-w-0 touch-manipulation items-center gap-3 rounded-xl px-4 text-left text-base phone:px-3 phone:text-sm focus-visible:outline-2 focus-visible:outline-primary",
                  on ? "shrink-0 text-primary" : "flex-1"
                )}
              >
                <Icon className={cn("size-5 shrink-0", !on && "text-muted-foreground")} aria-hidden="true" />
                {!on && <span className="line-clamp-2 leading-tight">{label}</span>}
              </button>
              {on && (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={tracks[id].volume}
                  onChange={(event) => setVolume(id, Number(event.target.value))}
                  aria-label={`${label} volume`}
                  data-vaul-no-drag
                  className="mr-4 h-12 min-w-0 flex-1 touch-none accent-primary"
                />
              )}
            </li>
          );
        })}
      </ul>
      {active > 0 && (
        <button
          type="button"
          onClick={togglePlayback}
          className="mt-3 flex h-13 w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-muted/60 text-base font-medium active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
        >
          {isPaused ? <Play className="size-5 fill-current" aria-hidden="true" /> : <Pause className="size-5 fill-current" aria-hidden="true" />}
          {isPaused ? "Play sounds" : "Pause sounds"}
        </button>
      )}
    </MobileDrawer>
  );
}
