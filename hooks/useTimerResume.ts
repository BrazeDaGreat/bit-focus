/**
 * Timer Resume Offer
 *
 * Set while the timer restores, when a reload or a closed tab paused a running
 * timer. `TimerResumeNotice` turns it into a toast; it is never persisted.
 *
 * @fileoverview Pending offer to resume a timer the page close paused
 */

import { create } from "zustand";

interface TimerResumeState {
  /** Seconds between the page closing and coming back, or null when nothing is offered. */
  awaySeconds: number | null;
  offer: (awaySeconds: number) => void;
  clear: () => void;
}

export const useTimerResume = create<TimerResumeState>((set) => ({
  awaySeconds: null,
  offer: (awaySeconds) => set({ awaySeconds }),
  clear: () => set({ awaySeconds: null }),
}));
