/**
 * Timer Resume Notice
 *
 * When a reload or a closed tab paused a running timer, says so and offers to
 * carry on. The time away is never counted. The toast leaves on its own once
 * the timer is started, reset or replaced from anywhere else.
 *
 * On the phone and tablet timer screens there is no toast: the big button already says
 * Resume, and the screen explains the pause above it.
 *
 * @fileoverview Toast offering to resume a timer paused by a page close
 */

"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { IoIosTimer } from "react-icons/io";
import { usePomoStatus } from "@/hooks/PomoContext";
import { useTimerResume } from "@/hooks/useTimerResume";
import { useScreen } from "@/hooks/useScreen";
import { isTimerPath } from "@/components/mobile/nav";
import { humanMinutes } from "@/lib/timerRing";

const TOAST_ID = "timer-resume";

/** Wait for the Toaster to mount before speaking up. */
const SHOW_DELAY_MS = 300;

export default function TimerResumeNotice(): null {
  const awaySeconds = useTimerResume((s) => s.awaySeconds);
  const clear = useTimerResume((s) => s.clear);
  const { state, start } = usePomoStatus();
  const waiting = !state.isRunning && state.hasElapsed;
  const screen = useScreen();
  const pathname = usePathname();
  const quiet = screen === null || (screen !== "desk" && isTimerPath(pathname));

  useEffect(() => {
    if (awaySeconds === null) return;
    if (!waiting) {
      clear();
      return;
    }
    if (quiet) return;
    const minutes = Math.round(awaySeconds / 60);
    const timer = setTimeout(() => {
      toast("Timer paused when the page closed", {
        id: TOAST_ID,
        icon: <IoIosTimer />,
        description: minutes > 0
          ? `You were away for ${humanMinutes(minutes)}. That time isn't counted.`
          : "Pick up where you left off.",
        duration: Infinity,
        closeButton: true,
        action: { label: "Resume", onClick: start },
        onDismiss: clear,
      });
    }, SHOW_DELAY_MS);
    return () => {
      clearTimeout(timer);
      toast.dismiss(TOAST_ID);
    };
  }, [awaySeconds, waiting, quiet, start, clear]);

  return null;
}
