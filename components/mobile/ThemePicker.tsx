/**
 * Theme Picker
 *
 * Every theme as its own colours and name, in one drawer.
 *
 * @fileoverview Theme drawer for phones
 */

"use client";

import type { JSX } from "react";
import { useTheme } from "next-themes";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { THEMES, normalizeThemeValue, type ThemeDefinition } from "@/lib/ThemeManager";
import { cn } from "@/lib/utils";

const GROUPS = [
  { label: null, themes: THEMES.filter((t) => t.value === "system") },
  { label: "Light", themes: THEMES.filter((t) => !t.isDark && t.value !== "system") },
  { label: "Dark", themes: THEMES.filter((t) => t.isDark) },
];

export default function ThemePicker({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}): JSX.Element {
  const { theme, setTheme } = useTheme();
  const current = normalizeThemeValue(theme);

  const option = ({ value, label, swatch: [background, accent, foreground] }: ThemeDefinition) => (
    <button
      key={value}
      type="button"
      aria-pressed={current === value}
      onClick={() => setTheme(value)}
      className={cn(
        "flex h-14 min-w-0 touch-manipulation items-center gap-3 rounded-xl px-3 text-left text-base transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary",
        current === value ? "bg-primary/12 font-semibold" : "active:bg-muted"
      )}
    >
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full border font-mono text-xs font-semibold"
        style={{ backgroundColor: background, borderColor: accent, color: foreground }}
        aria-hidden="true"
      >
        <span className="size-3 rounded-full" style={{ backgroundColor: accent }} />
      </span>
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <MobileDrawer open={open} onOpenChange={onOpenChange} title="Theme" bodyClassName="px-3">
      {GROUPS.map(({ label, themes }) => (
        <div key={label ?? "system"} role="group" aria-label={label ?? undefined} className="mb-3">
          {label && <h3 className="px-3 pb-1 text-sm font-medium text-muted-foreground">{label}</h3>}
          <div className="grid grid-cols-2 gap-1">{themes.map(option)}</div>
        </div>
      ))}
    </MobileDrawer>
  );
}
