/**
 * Update Notice
 *
 * Registers the service worker that lets the app open offline, and offers a
 * reload once a newer build is waiting. Nothing switches until the person
 * asks, so nobody loses what they are typing.
 *
 * @fileoverview Service worker registration and the "Update ready" toast
 */

"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { reloadApp } from "@/lib/app-reload";
import { applyUpdate, createUpdateCheck, watchForUpdate } from "@/lib/sw-update";

/**
 * Renders nothing.
 */
export default function UpdateNotice(): null {
  useEffect(() => {
    // Only production builds get a service worker: in development it would
    // cache hot-reloaded chunks and serve stale code.
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const container = navigator.serviceWorker;
    let active = true;
    let stop = () => {};

    container
      .register("/sw.js", { updateViaCache: "none" })
      .then((registration) => {
        if (!active) return;
        const unwatch = watchForUpdate(registration, container, () => {
          toast("Update ready", {
            id: "app-update",
            icon: <RefreshCw className="size-4" />,
            duration: Infinity,
            // Closing it is fine: the next visit offers the update again.
            closeButton: true,
            action: {
              label: "Reload",
              onClick: () => applyUpdate(registration, container, reloadApp),
            },
          });
        });
        const check = createUpdateCheck(registration);
        const onVisibility = () =>
          check(document.visibilityState === "visible", navigator.onLine);
        document.addEventListener("visibilitychange", onVisibility);
        stop = () => {
          unwatch();
          document.removeEventListener("visibilitychange", onVisibility);
        };
      })
      .catch((error) => {
        console.warn("Service worker registration failed:", error);
      });

    return () => {
      active = false;
      stop();
    };
  }, []);

  return null;
}
