/**
 * The timer screen's frame, shared with its skeleton so nothing moves when the
 * real one arrives. Upright it is one column with the controls in thumb reach;
 * sideways the clock takes the left and the controls the right.
 */
export const TIMER_SCREEN =
  "relative isolate mx-auto flex w-full max-w-lg flex-[1_0_auto] flex-col px-4 pt-2 pb-2 wide:grid wide:max-w-4xl wide:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] wide:grid-rows-[auto_minmax(0,1fr)] wide:gap-x-8 wide:pr-[max(1rem,env(safe-area-inset-right))] wide:pb-1 wide:pl-[max(1rem,env(safe-area-inset-left))]";

/** Mode switch before a session, its state during one. Same height either way. */
export const TIMER_TOP = "flex h-14 shrink-0 items-center justify-center wide:col-start-2";

/** Takes whatever height is left; the digits size themselves to it. */
export const TIMER_CLOCK =
  "flex min-h-32 flex-1 items-center justify-center [container-type:size] wide:col-start-1 wide:row-span-2 wide:row-start-1";

export const TIMER_CONTROLS = "flex shrink-0 flex-col gap-2 wide:col-start-2 wide:justify-end";

/** Keep the clock in place when the note is replaced or disappears. */
export const TIMER_NOTE = "flex h-12 shrink-0 items-center justify-center text-center wide:h-10";

export const TIMER_TARGET = "h-[4.5rem] shrink-0 wide:h-16";

export const TIMER_PRIMARY =
  "flex h-[4.5rem] w-full touch-manipulation items-center justify-center gap-3 rounded-2xl text-xl font-semibold wide:h-16";
