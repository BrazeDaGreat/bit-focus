/**
 * Multitask Store - A Second Tag For The Running Session
 *
 * While a timer runs on the Focus page, a second tag can ride along with it.
 * When the session is saved, the time from the moment that tag was added is
 * logged under it as well, as its own session. The second tag only lasts for
 * the session it was added to: finishing, resetting or replacing the session
 * clears it.
 *
 * Device-local, like the rest of the live timer state, so it survives a reload
 * but never syncs to another device.
 *
 * @fileoverview Second tag attached to the session on the clock.
 * @author BIT Focus Development Team
 * @since v0.26.1-beta
 */

import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import type { FocusSegment } from "@/lib/timer-state";

/** localStorage key. Listed with the other device-local timer keys. */
export const MULTITASK_STORAGE_KEY = "pomoMultitask";

/** The extra tag and when it joined the session. */
export interface Multitask {
  tag: string;
  /** When the tag was added (ms). Only time after this is logged under it. */
  since: number;
}

interface MultitaskState {
  multitask: Multitask | null;
  /** Attach a second tag from now on. Replaces any earlier one. */
  setMultitask: (tag: string) => void;
  /** Drop the second tag. */
  clearMultitask: () => void;
}

const storage: PersistStorage<Pick<MultitaskState, "multitask">> = {
  getItem: (key) => {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : null;
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
  removeItem: (key) => {
    try { localStorage.removeItem(key); } catch {}
  },
};

export const useMultitask = create<MultitaskState>()(
  persist(
    (set) => ({
      multitask: null,
      setMultitask: (tag) => {
        const trimmed = tag.trim();
        if (!trimmed) return;
        set({ multitask: { tag: trimmed, since: Date.now() } });
      },
      clearMultitask: () => set({ multitask: null }),
    }),
    {
      name: MULTITASK_STORAGE_KEY,
      storage,
      partialize: (state) => ({ multitask: state.multitask }),
    }
  )
);

/**
 * The stretches of a session that fall after the second tag was added.
 *
 * @param segments - The session's active stretches.
 * @param since - When the second tag joined (ms).
 */
export function multitaskSegments(segments: FocusSegment[], since: number): FocusSegment[] {
  return segments
    .map((seg) => ({ start: Math.max(seg.start, since), end: seg.end }))
    .filter((seg) => seg.end > seg.start);
}
