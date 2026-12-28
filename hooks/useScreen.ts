/**
 * Screen Detection
 *
 * Decides which shell the app draws. A phone is anything narrower than the `md`
 * breakpoint, or a short touch screen, so turning a phone on its side does not
 * swap the whole app. A tablet is any larger touch screen, and any window still
 * too narrow for the desktop layout. Everything else is a desk. Mirrors the
 * `phone`, `tablet` and `desk` variants in globals.css.
 *
 * @fileoverview Whether to draw the phone, tablet or desktop interface
 */

import { useSyncExternalStore } from "react";

export type Screen = "phone" | "tablet" | "desk";

const PHONE_QUERY = "(width < 48rem), ((height <= 500px) and (pointer: coarse))";
/** Phone or tablet. */
const TOUCH_QUERY = "(width < 64rem), (pointer: coarse)";

function subscribe(onChange: () => void): () => void {
  const queries = [PHONE_QUERY, TOUCH_QUERY].map((query) => window.matchMedia(query));
  for (const query of queries) query.addEventListener("change", onChange);
  return () => {
    for (const query of queries) query.removeEventListener("change", onChange);
  };
}

/** The screen right now. Browser only; components want {@link useScreen}. */
export function readScreen(): Screen {
  if (window.matchMedia(PHONE_QUERY).matches) return "phone";
  return window.matchMedia(TOUCH_QUERY).matches ? "tablet" : "desk";
}

/**
 * @returns Null on the server and while hydrating, when only CSS can tell:
 *   draw every candidate and show one with `hidden phone:contents` and so on.
 */
export function useScreen(): Screen | null {
  return useSyncExternalStore<Screen | null>(subscribe, readScreen, () => null);
}
