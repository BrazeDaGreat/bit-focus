/**
 * App-Initiated Reloads
 *
 * A reload the app asks for (installing an update, recovering from a crash)
 * must not pause a running timer, whatever the reload preference says. The
 * mark lives in sessionStorage, so it reaches only this tab and is used once.
 *
 * @fileoverview Reload the page without interrupting the timer
 */

const KEY = "bitfocus.appReload";

/** Reload now, keeping a running timer running. */
export function reloadApp(): void {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Storage blocked: the reload still happens, the timer pauses.
  }
  window.location.reload();
}

/** Whether the app reloaded this page itself. Clears the mark. */
export function takeAppReload(): boolean {
  try {
    const marked = sessionStorage.getItem(KEY) === "1";
    sessionStorage.removeItem(KEY);
    return marked;
  } catch {
    return false;
  }
}
