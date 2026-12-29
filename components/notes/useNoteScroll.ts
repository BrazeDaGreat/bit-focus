import { useCallback, useLayoutEffect, useRef, type UIEvent } from "react";

/** Restore the Notes pane independently of the browser's document scroll. */
export function useNoteScroll(pageKey: string, loaded: boolean) {
  const paneRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const offsets = useRef(new Map<string, number>());
  const restoration = useRef<ResizeObserver | null>(null);

  const stopRestoring = useCallback(() => {
    restoration.current?.disconnect();
    restoration.current = null;
  }, []);

  useLayoutEffect(() => {
    const pane = paneRef.current;
    const content = contentRef.current;
    const target = offsets.current.get(pageKey) ?? 0;
    if (!pane || !content || !target) return;

    function restore() {
      if (!pane) return;
      pane.scrollTop = target;
      // The editor or its images may still be loading when the browser clamps.
      if (pane.scrollTop >= target - 1) stopRestoring();
    }

    const observer = new ResizeObserver(restore);
    restoration.current = observer;
    observer.observe(content);
    observer.observe(pane);
    restore();
    return stopRestoring;
  }, [loaded, pageKey, stopRestoring]);

  function rememberScroll(event: UIEvent<HTMLElement>) {
    if (!restoration.current && event.target === event.currentTarget) {
      offsets.current.set(pageKey, event.currentTarget.scrollTop);
    }
  }

  return { paneRef, contentRef, rememberScroll, stopRestoring };
}
