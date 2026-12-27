/**
 * Multitask - A Second Tag For The Running Session
 *
 * Sits under the session actions on the Focus page while focus is on the
 * clock. Pick a second tag and the time from then until the session ends is
 * logged under both tags, as two separate sessions. The second tag is removed
 * when the session finishes.
 *
 * @fileoverview Multitask control for the Focus page timer stage.
 * @author BIT Focus Development Team
 * @since v0.26.1-beta
 */

import { type JSX, useState } from "react";
import { FaLayerGroup, FaXmark } from "react-icons/fa6";
import { Button } from "@/components/ui/button";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePomoStatus } from "@/hooks/PomoContext";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useMultitask } from "@/hooks/useMultitask";
import { useTag } from "@/hooks/useTag";
import { cn } from "@/lib/utils";

const PICKER_TITLE = "Multitask";
const PICKER_DESCRIPTION =
  "Log the rest of this session under a second tag as well. It is removed when the session ends.";

/**
 * Multitask control. Renders a fixed-height row so the timer stage never
 * shifts when the control appears or changes.
 */
export default function MultitaskRow(): JSX.Element {
  const { state } = usePomoStatus();
  const globalTag = useTag((s) => s.tag);
  const savedTags = useTag((s) => s.savedTags);
  const multitask = useMultitask((s) => s.multitask);
  const setMultitask = useMultitask((s) => s.setMultitask);
  const clearMultitask = useMultitask((s) => s.clearMultitask);
  const [open, setOpen] = useState(false);
  const isMobile = useIsMobile();

  const mainTag = state.task?.tag || globalTag || "Focus";
  const onFocus = state.phase === "focus" && (state.isRunning || state.hasElapsed);
  const colorOf = (tag: string) => savedTags.find((t) => t.t === tag)?.c;
  const choices = savedTags.filter((t) => t.t !== mainTag);

  const pick = (tag: string) => {
    // Changing the second tag keeps its start, so no time already counted is lost.
    if (multitask) useMultitask.setState({ multitask: { ...multitask, tag } });
    else setMultitask(tag);
    setOpen(false);
  };

  const content = (
    <div className="flex flex-col gap-3">
      {!isMobile && (
        <div>
          <p className="text-sm font-medium">{PICKER_TITLE}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{PICKER_DESCRIPTION}</p>
        </div>
      )}
      {choices.length > 0 ? (
        <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto overscroll-contain md:max-h-36 md:gap-1.5">
          {choices.map((savedTag) => (
            <button
              type="button"
              key={savedTag.t}
              onClick={() => pick(savedTag.t)}
              aria-pressed={multitask?.tag === savedTag.t}
              className={cn(
                "min-h-10 touch-manipulation rounded-full px-3 text-sm font-medium transition-opacity hover:opacity-80 md:min-h-0 md:px-2.5 md:py-1 md:text-xs",
                multitask?.tag === savedTag.t && "ring-2 ring-offset-1 ring-offset-background"
              )}
              style={{
                backgroundColor: savedTag.c + "33",
                color: savedTag.c,
                border: `1px solid ${savedTag.c}55`,
              }}
            >
              {savedTag.t}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Save another tag first. Tags you have saved appear here.
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">
        Gems are earned once, for the main tag.
      </p>
    </div>
  );

  const wrap = (trigger: JSX.Element) =>
    isMobile ? (
      <MobileDrawer
        open={open}
        onOpenChange={setOpen}
        trigger={trigger}
        title={PICKER_TITLE}
        description={PICKER_DESCRIPTION}
      >
        {content}
      </MobileDrawer>
    ) : (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent className="w-64 rounded-xl p-3">{content}</PopoverContent>
      </Popover>
    );

  let body: JSX.Element | null = null;
  if (onFocus && multitask) {
    const since = new Date(multitask.since).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    body = (
      <div
        className="flex h-8 items-center gap-1 rounded-full border bg-card/60 pl-3 pr-1 text-xs motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
        role="group"
        aria-label={`Multitasking: ${mainTag} and ${multitask.tag}`}
      >
        <TagDot tag={mainTag} color={colorOf(mainTag)} />
        <span aria-hidden="true" className="px-0.5 text-muted-foreground">+</span>
        {wrap(
          <button
            type="button"
            title="Change the second tag"
            className="flex min-w-0 items-center rounded-full px-1 py-0.5 font-medium hover:bg-muted/60"
          >
            <TagDot tag={multitask.tag} color={colorOf(multitask.tag)} />
          </button>
        )}
        <span className="ml-1 whitespace-nowrap text-muted-foreground">since {since}</span>
        <button
          type="button"
          onClick={clearMultitask}
          title="Stop multitasking"
          aria-label="Stop multitasking"
          className="ml-1 grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <FaXmark className="size-3" />
        </button>
      </div>
    );
  } else if (onFocus) {
    body = wrap(
      <Button
        variant="ghost"
        size="sm"
        className="h-8 rounded-lg px-2 text-xs text-muted-foreground has-[>svg]:px-2 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      >
        <FaLayerGroup className="size-3.5" aria-hidden="true" />
        Multitask
      </Button>
    );
  }

  return <div className="flex h-8 items-center justify-center">{body}</div>;
}

function TagDot({ tag, color }: { tag: string; color?: string }): JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: color ?? "var(--muted-foreground)" }}
      />
      <span className="max-w-[9rem] truncate font-medium">{tag}</span>
    </span>
  );
}
