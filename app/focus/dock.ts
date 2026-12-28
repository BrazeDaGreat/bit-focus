/**
 * The one button style in the dock.
 *
 * Every control — mode, start, reset, tag, goal, tools — is this shape: 40px
 * tall, `rounded-lg`, icon then optional label. Only the primary action is
 * filled; state is carried by a quiet `bg-muted` fill.
 */
export const DOCK_BUTTON_BASE =
  "flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50";
export const DOCK_SLOT_BUTTON =
  "min-w-0 justify-center gap-1 whitespace-nowrap px-1.5 text-xs";
export const DOCK_BUTTON_ENTER =
  "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out";
