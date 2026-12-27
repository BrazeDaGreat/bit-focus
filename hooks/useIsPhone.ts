/**
 * Phone Detection
 *
 * Decides which shell the app draws: the phone one (Timer, Tasks, More) or the
 * full one. A phone is anything narrower than the `md` breakpoint, or a short
 * touch screen, so turning a phone on its side does not swap the whole app for
 * the desktop layout. Mirrors the `phone` and `desk` variants in globals.css.
 *
 * @fileoverview Whether to draw the phone interface
 */

import { useSyncExternalStore } from "react";

export const PHONE_QUERY = "(width < 48rem), ((height <= 500px) and (pointer: coarse))";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * @returns Null on the server and while hydrating, when only CSS can tell:
 *   draw both and hide one with `phone:hidden` and `desk:hidden`.
 */
export function useIsPhone(): boolean | null {
  return useSyncExternalStore<boolean | null>(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => null
  );
}
