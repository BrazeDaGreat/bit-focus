"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Search, Wind, X } from "lucide-react";
import { toast } from "sonner";
import { AMBIENCES, filterAmbiences } from "@/lib/ambiences";
import { useAmbience } from "@/hooks/useAmbience";
import { cn } from "@/lib/utils";
import { createMixer } from "@/lib/ambience-audio";

/** One player for the whole shell, even if both controls are off screen. */
export function AmbienceAudio() {
  useEffect(() => {
    const mixer = createMixer((label) => {
      toast.error(`Couldn’t play ${label}. Check your connection and try again.`, { id: "ambience-failed" });
    });
    const sync = () => {
      const { tracks, isPaused } = useAmbience.getState();
      for (const sound of AMBIENCES) {
        const track = tracks[sound.id];
        mixer.set(sound, !isPaused && track?.enabled ? track.volume : null);
      }
    };
    sync();
    const unsubscribe = useAmbience.subscribe(sync);
    // Browsers can block autoplay of a restored mix until a user gesture.
    document.addEventListener("pointerup", sync, { once: true });
    document.addEventListener("keydown", sync, { once: true });
    return () => {
      unsubscribe();
      document.removeEventListener("pointerup", sync);
      document.removeEventListener("keydown", sync);
      mixer.dispose();
    };
  }, []);
  return null;
}

export function AmbienceMixer({ touch = false }: { touch?: boolean }) {
  const { tracks, toggle, setVolume, isPaused, togglePlayback } = useAmbience();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const active = AMBIENCES.filter(sound => tracks[sound.id]?.enabled).length;
  const results = filterAmbiences(tracks, query);
  const PlaybackIcon = isPaused ? Play : Pause;

  function search(text: string) {
    setQuery(text);
    if (list.current) list.current.scrollTop = 0;
  }

  return (
    <div className={cn("flex min-h-0 flex-col gap-2", !touch && "rounded-lg border bg-card/40 p-2.5")}>
      <div className="flex shrink-0 items-center gap-2">
        {!touch && <Wind className="size-3.5 text-muted-foreground" aria-hidden />}
        <span className={cn("font-medium", touch ? "text-sm" : "text-xs")}>
          {touch ? `${active} selected` : "Ambience"}
        </span>
        {!touch && active > 0 && (
          <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold tabular-nums text-primary">
            {active}
          </span>
        )}
        <button
          type="button"
          disabled={!active}
          aria-label={touch ? (isPaused ? "Play sounds" : "Pause sounds") : `${isPaused ? "Play" : "Pause"} selected ambience sounds`}
          onClick={togglePlayback}
          className={cn("ml-auto flex touch-manipulation items-center justify-center gap-2 rounded-md text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:bg-accent disabled:opacity-35",
            touch ? "h-11 px-3 text-sm font-medium" : "size-6")}
        >
          <PlaybackIcon aria-hidden className={cn("fill-current", touch ? "size-4" : "size-3")} />
          {touch && (isPaused ? "Play sounds" : "Pause sounds")}
        </button>
      </div>
      <div data-vaul-no-drag className={cn("flex shrink-0 items-center gap-2 rounded-lg border bg-background/60 pl-2 text-muted-foreground focus-within:ring-2 focus-within:ring-ring", touch ? "h-11" : "h-8")}>
        <Search className="size-3.5 shrink-0" aria-hidden />
        <input
          ref={input}
          type="search"
          placeholder="Search sounds"
          aria-label="Search sounds"
          value={query}
          onChange={e => search(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Escape" && query) {
              e.preventDefault();
              search("");
            }
          }}
          className={cn("min-w-0 flex-1 bg-transparent text-foreground outline-none [&::-webkit-search-cancel-button]:hidden", touch ? "text-base" : "text-xs")}
        />
        {query && <button type="button" aria-label="Clear sound search" onClick={() => { search(""); input.current?.focus(); }}
          className={cn("grid shrink-0 place-items-center rounded-md hover:text-foreground", touch ? "size-11" : "size-7")}><X className="size-4" /></button>}
      </div>
      <ul ref={list} className={cn("grid min-h-0 content-start gap-1 overflow-y-auto overscroll-contain pr-1 [overflow-anchor:none]",
        touch ? "max-h-[52dvh] grid-cols-2 gap-2" : "max-h-44 grid-cols-1")}>
        {results.map(({ id, label, icon: Icon }) => {
          const enabled = !!tracks[id]?.enabled;
          const volume = tracks[id]?.volume ?? 0;
          return (
            <li key={id} className={cn("min-w-0 rounded-lg border transition-colors",
              enabled ? "border-primary/30 bg-primary/10 text-primary" : "border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              touch && (enabled ? "col-span-2 flex items-center" : "bg-muted/40"))}>
              <button
                type="button"
                aria-pressed={enabled}
                aria-label={touch ? label : `${enabled ? "Stop" : "Play"} ${label}`}
                onClick={event => {
                  toggle(id);
                  if (!enabled && list.current) list.current.scrollTop = 0;
                  if (event.detail === 0) event.currentTarget.focus({ preventScroll: true });
                }}
                className={cn("flex min-w-0 touch-manipulation items-center gap-2 rounded-lg text-left font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-accent/60",
                  touch ? "min-h-14 px-3 text-sm" : "w-full px-2 text-xs", touch && enabled ? "w-1/2" : "w-full", !touch && (enabled ? "h-7" : "h-9"))}>
                <Icon className={cn("shrink-0", touch ? "size-4" : "size-3.5")} aria-hidden />
                <span className="line-clamp-2 leading-tight">{label}</span>
              </button>
              {enabled && (
                <div className={cn("flex min-w-0 items-center gap-1 pr-2", touch ? "flex-1" : "pl-7")}>
                  <input type="range" min={0} max={100} step={1}
                    value={Math.round(volume * 100)}
                    aria-label={`${label} volume`}
                    aria-valuetext={`${Math.round(volume * 100)}%`}
                    onChange={event => setVolume(id, event.currentTarget.valueAsNumber / 100)}
                    data-vaul-no-drag
                    className={cn("min-w-0 flex-1 cursor-pointer touch-none accent-primary", touch ? "h-12" : "h-5")} />
                  <span className="w-8 text-right text-[10px] tabular-nums">{Math.round(volume * 100)}%</span>
                </div>
              )}
            </li>
          );
        })}
        {!results.length && <li role="status" className="col-span-full py-4 text-center text-sm text-muted-foreground">No matching sounds</li>}
      </ul>
    </div>
  );
}
