/**
 * Global Keyboard Shortcuts - Listener and Help Dialog
 *
 * Mounts a single window-level `keydown` listener implementing every
 * application-wide shortcut defined in `hooks/useShortcuts.ts`, and renders
 * the screen-centered help dialog listing them.
 *
 * Behavior rules:
 * - Shortcuts are ignored while typing in inputs, textareas, selects, or
 *   contenteditable regions (e.g. the Tiptap notepad), so plain letter keys
 *   are safe to use as bindings.
 * - Shortcuts gated behind a disabled feature toggle are inert and hidden
 *   from the help dialog.
 * - The sidebar toggle (Ctrl/⌘+B) is implemented by the sidebar primitive
 *   itself; it is only documented here.
 *
 * @fileoverview Global shortcut handling and shortcuts help dialog
 * @author BIT Focus Development Team
 * @since v0.18.5
 */

"use client";

import { Fragment, memo, useEffect, useMemo, useState, type JSX } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { visitPage } from "@/lib/command-history";
import { ResponsiveDialog } from "@/components/ui/mobile-drawer";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useConfig } from "@/hooks/useConfig";
import { usePomoStatus } from "@/hooks/PomoContext";
import { cycleSavedTag } from "@/hooks/useTag";
import { toast } from "sonner";
import { useNotepad } from "@/hooks/useNotepad";
import { QuickJot } from "@/components/notepad/QuickJot";
import {
  activeShortcuts,
  useCommandPalette,
  useShortcutsDialog,
  type ShortcutCategory,
  type ShortcutDef,
} from "@/hooks/useShortcuts";

/**
 * The palette (cmdk plus a long list of icons) is only needed once someone
 * asks for it, so it is fetched on first open rather than with the app frame.
 */
const CommandPalette = dynamic(() => import("@/components/CommandPalette"), {
  ssr: false,
});

/** True when the keystroke originates from a text-editing context */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Global Shortcuts Component
 *
 * Attaches the window keydown listener and renders the help dialog. Mount
 * once inside the app frame (requires Pomo and Sidebar providers above it).
 *
 * @returns The shortcuts help dialog (listener has no visual output)
 */
export default function GlobalShortcuts(): JSX.Element {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => { visitPage(pathname); }, [pathname]);
  const { start, pause, reset, extend, state } = usePomoStatus();
  const featureToggles = useConfig((s) => s.featureToggles);
  const setHelpOpen = useShortcutsDialog((s) => s.setHelpOpen);

  // Mount the palette the first time it opens, then keep it mounted so it
  // keeps its state and its close animation.
  const paletteOpen = useCommandPalette((s) => s.paletteOpen);
  const [paletteRequested, setPaletteRequested] = useState(false);
  useEffect(() => {
    if (paletteOpen) setPaletteRequested(true);
  }, [paletteOpen]);

  const shortcuts = useMemo(
    () => activeShortcuts(featureToggles),
    [featureToggles]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      // Let the active dialog, menu or picker own its complete key sequence.
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]')) return;

      // ── Notepad (Alt+N works even when typing) ──
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        const store = useNotepad.getState();
        store.setIsOpen(!store.isOpen);
        return;
      }

      // ── Command palette (Ctrl/⌘+K works even when typing) ──
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const palette = useCommandPalette.getState();
        palette.setPaletteOpen(!palette.paletteOpen);
        return;
      }

      if (useCommandPalette.getState().paletteOpen || isTypingTarget(e.target)) return;
      // Leave browser/OS combos alone (sidebar's own Ctrl+B included)
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // ── Quick Jot (J key opens distraction jot) ──
      if (!e.shiftKey && e.key.toLowerCase() === "j") {
        e.preventDefault();
        useNotepad.getState().setIsJotOpen(true);
        return;
      }

      // ── Help dialog ──
      if (e.key === "?") {
        e.preventDefault();
        setHelpOpen(!useShortcutsDialog.getState().helpOpen);
        return;
      }

      // ── Timer ──
      if (e.code === "Space" && !e.shiftKey) {
        if (e.target instanceof Element && e.target.closest('button, a, [role="button"], [role="checkbox"], [role="switch"]')) return;
        e.preventDefault();
        if (state.isRunning) pause();
        else start();
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        reset();
        return;
      }
      // "+" is Shift+= on most layouts; accept "=" too so Shift is optional
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        if (state.mode !== "pomodoro") {
          toast("Adding time works in Pomodoro mode.");
          return;
        }
        extend();
        toast("Added 5 minutes.");
        return;
      }
      if (!e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        if (state.mode === "pomodoro" && state.phase === "break") reset();
        return;
      }
      if (e.key === "]" || e.key === "[") {
        e.preventDefault();
        const next = cycleSavedTag(e.key === "]" ? 1 : -1);
        toast(next ? `Tag: #${next}` : "No saved tags yet. Add some from Home.");
        return;
      }

      // ── Navigation (plain letter keys) ──
      if (e.shiftKey) return;
      const nav = shortcuts.find(
        (s) => s.action === "nav" && s.keys[0].toLowerCase() === e.key.toLowerCase()
      );
      if (nav?.href) {
        e.preventDefault();
        router.push(nav.href);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcuts, router, start, pause, reset, extend, state.isRunning, state.mode, state.phase, setHelpOpen]);

  return (
    <>
      <ShortcutsDialog shortcuts={shortcuts} />
      {paletteRequested && <CommandPalette />}
      <QuickJot />
    </>
  );
}


/**
 * Shortcuts Help Dialog
 *
 * Screen-centered dialog listing all currently active shortcuts, grouped
 * by category with kbd-styled key caps.
 */
const ShortcutsDialog = memo(function ShortcutsDialog({
  shortcuts,
}: {
  shortcuts: ShortcutDef[];
}): JSX.Element {
  const helpOpen = useShortcutsDialog((s) => s.helpOpen);
  const setHelpOpen = useShortcutsDialog((s) => s.setHelpOpen);

  const renderCategory = (category: ShortcutCategory) => {
    const group = shortcuts.filter((s) => s.category === category);
    if (group.length === 0) return null;
    return (
      <div key={category} className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 px-1">
          {category}
        </h3>
        <div className="rounded-lg border bg-card text-card-foreground shadow-xs divide-y divide-border/50 overflow-hidden">
          {group.map((s) => (
            <div
              key={s.description}
              className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm hover:bg-muted/30 transition-colors"
            >
              <span className="text-muted-foreground/90 font-medium">{s.description}</span>
              <KbdGroup className="shrink-0">
                {s.keys.map((k, i) => (
                  <Fragment key={k}>
                    {i > 0 && (
                      <span className="text-muted-foreground/60 text-xs font-bold">+</span>
                    )}
                    <Kbd className="bg-background shadow-xs font-mono font-bold border-muted-foreground/20">{k}</Kbd>
                  </Fragment>
                ))}
              </KbdGroup>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <ResponsiveDialog
      open={helpOpen}
      onOpenChange={setHelpOpen}
      title="Keyboard shortcuts"
      description="Shortcuts work anywhere in the app, except while typing. Page shortcuts only work on that page."
      dialogContentClassName="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] sm:max-w-[min(72rem,calc(100%-2rem))]"
      dialogHeaderClassName="pr-6"
      dialogBodyClassName="overflow-y-auto overscroll-contain"
    >
      <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
        {renderCategory("Navigation")}
        {renderCategory("General")}
        <div className="grid items-start gap-4 md:col-span-2 md:grid-cols-2 lg:col-span-1 lg:grid-cols-1">
          {renderCategory("Timer")}
          {renderCategory("Calendar")}
        </div>
      </div>
    </ResponsiveDialog>
  );
});
