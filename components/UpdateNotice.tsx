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

import { useEffect, useState } from "react";
import { useQuietFocus } from "@/hooks/useQuietFocus";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { reloadApp } from "@/lib/app-reload";
import { applyUpdate, createUpdateCheck, watchForUpdate } from "@/lib/sw-update";

/**
 * Renders nothing.
 */
export default function UpdateNotice(): null {
  const quiet = useQuietFocus();
  const [ready, setReady] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (quiet) {
      toast.dismiss("app-update");
      return;
    }
    const timer = setTimeout(() => {
      if (!ready.waiting) return;
      toast("Update ready", {
        id: "app-update",
        icon: <RefreshCw className="size-4" />,
        duration: Infinity,
        closeButton: true,
        onDismiss: () => setReady(null),
        action: {
          label: "Reload",
          onClick: () => applyUpdate(ready, navigator.serviceWorker, reloadApp),
        },
      });
    }, 2500);
    return () => clearTimeout(timer);
  }, [ready, quiet]);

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
          setReady(registration);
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
