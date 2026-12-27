/**
 * Focus Pick
 *
 * The task lined up on the phone timer before Start is pressed. The timer
 * itself only knows a task once it runs, and forgets it when a session ends;
 * this keeps the row above Start pointing at the same task in between.
 *
 * Held in sessionStorage: it survives a reload, never syncs, and is not data.
 *
 * @fileoverview Task chosen on the phone timer
 */

import { create } from "zustand";
import type { PomoState } from "@/hooks/PomoContext";

export type TimerTask = NonNullable<PomoState["task"]>;

const KEY = "bitf.focus-pick";

function read(): TimerTask | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return value && typeof value.uid === "string" && typeof value.title === "string" && typeof value.tag === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}

interface FocusPickState {
  pick: TimerTask | null;
  setPick: (pick: TimerTask | null) => void;
}

export const useFocusPick = create<FocusPickState>((set) => ({
  pick: typeof window === "undefined" ? null : read(),
  setPick: (pick) => {
    try {
      if (pick) sessionStorage.setItem(KEY, JSON.stringify(pick));
      else sessionStorage.removeItem(KEY);
    } catch {
      // Private mode: the pick lasts until the page closes.
    }
    set({ pick });
  },
}));
