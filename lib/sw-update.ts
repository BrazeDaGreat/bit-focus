/**
 * Service Worker Updates
 *
 * A new build's worker installs and waits, so the open tab keeps the files it
 * started with until the person chooses to reload.
 *
 * @fileoverview Notice a waiting worker and hand over to it on request
 */

/** How often a tab coming back into view asks for a newer build. */
export const CHECK_EVERY_MS = 60 * 60 * 1000;

/** Reload anyway if the new worker has not taken over by then. */
export const ACTIVATE_TIMEOUT_MS = 4000;

type Container = Pick<ServiceWorkerContainer, "controller" | "addEventListener" | "removeEventListener">;

/**
 * Call `onReady` when a newer build is installed and waiting. A first visit has
 * no controlling worker, so it never counts as an update.
 *
 * @returns Stops watching.
 */
export function watchForUpdate(
  registration: ServiceWorkerRegistration,
  container: Container,
  onReady: () => void
): () => void {
  const cleanups: Array<() => void> = [];
  const ready = () => {
    if (container.controller) onReady();
  };
  const watch = (worker: ServiceWorker | null) => {
    if (!worker) return;
    const check = () => {
      if (worker.state === "installed" && registration.active && registration.active !== worker) ready();
    };
    worker.addEventListener("statechange", check);
    cleanups.push(() => worker.removeEventListener("statechange", check));
    check();
  };

  if (registration.waiting && registration.active) ready();
  watch(registration.installing);
  const found = () => watch(registration.installing);
  registration.addEventListener("updatefound", found);
  cleanups.push(() => registration.removeEventListener("updatefound", found));

  return () => cleanups.forEach((stop) => stop());
}

/**
 * Switch to the waiting worker, then reload once. Only the tab that calls this
 * reloads; the listener is added here, so other tabs never react.
 */
export function applyUpdate(
  registration: ServiceWorkerRegistration,
  container: Container,
  reload: () => void
): void {
  const waiting = registration.waiting;
  // Nothing waiting: another tab already switched, so this one only reloads.
  if (!waiting) {
    reload();
    return;
  }

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(fallback);
    container.removeEventListener("controllerchange", finish);
    reload();
  };
  container.addEventListener("controllerchange", finish);
  const fallback = setTimeout(finish, ACTIVATE_TIMEOUT_MS);
  waiting.postMessage({ type: "SKIP_WAITING" });
}

/** A visibility handler that checks for a newer build, at most once an hour. */
export function createUpdateCheck(
  registration: Pick<ServiceWorkerRegistration, "update">,
  now: () => number = Date.now
): (visible: boolean, online: boolean) => void {
  // Registering has just checked.
  let last = now();
  return (visible, online) => {
    if (!visible || !online || now() - last < CHECK_EVERY_MS) return;
    last = now();
    registration.update().catch(() => {
      // Unreachable server: the next visit tries again.
    });
  };
}
