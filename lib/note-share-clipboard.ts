/** Try both browser copy APIs. Success always means a write was reported. */
export async function copyNoteShareLink(value: string, scope?: HTMLElement, page = document): Promise<boolean> {
  try {
    const clipboard = page.defaultView?.navigator.clipboard;
    if (clipboard) {
      await clipboard.writeText(value);
      return true;
    }
  } catch { /* Permission or user activation may block the async API. */ }

  const active = page.activeElement as HTMLElement | null;
  const field = page.createElement("textarea");
  field.value = value;
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  try {
    // Keep focus inside the dialog's focus trap when copying there.
    (scope?.isConnected ? scope : page.body).append(field);
    field.focus({ preventScroll: true });
    field.select();
    field.setSelectionRange(0, value.length);
    return page.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    if (active?.isConnected) active.focus({ preventScroll: true });
  }
}
