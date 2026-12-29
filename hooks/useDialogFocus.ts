import { useRef } from "react";

/** Controlled dialogs often open from a shortcut or an ordinary button.
 * Radix only restores its own Trigger, so remember the actual opener too. */
export function useDialogFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus(event: Event) {
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active !== document.body &&
        !(event.target instanceof Element && event.target.contains(active)) ? active : null;
    },
    onCloseAutoFocus(event: Event) {
      const target = opener.current;
      opener.current = null;
      if (event.defaultPrevented || !target?.isConnected || target.closest('[inert], [aria-hidden="true"]')) return;
      if (document.activeElement?.closest('[role="dialog"][data-state="open"]') &&
          !document.activeElement.closest('[role="dialog"]')?.contains(target)) return;
      target.focus({ preventScroll: true });
      if (document.activeElement === target) event.preventDefault();
    },
  };
}
