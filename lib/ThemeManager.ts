/**
 * Theme Manager - Single Source of Truth for Themes
 *
 * Every theme's metadata lives here: value, label, picker icon, onboarding
 * swatch, and dark flag. Adding a theme means:
 *   1. Add a CSS class block in `app/globals.css` (Tailwind needs real CSS).
 *   2. Add one entry to `THEMES` below.
 * Everything else (sidebar picker, onboarding, layout provider mapping,
 * dark detection) derives from this registry.
 *
 * Retired theme values never disappear from storage on their own: the stored
 * choice syncs between devices and travels inside backups. Each retired value
 * stays in {@link LEGACY_THEME_ALIASES}, pointing at the theme that kept its
 * look, so it keeps rendering correctly and is rewritten on first load.
 *
 * @fileoverview Central theme registry for BIT Focus
 * @author BIT Focus Development Team
 */

import type { IconType } from "react-icons";
import { FaSun, FaMoon } from "react-icons/fa";
import {
  FaGear,
  FaGem,
  FaPaintbrush,
  FaHeart,
  FaBook,
  FaFire,
} from "react-icons/fa6";
import { IoColorPalette } from "react-icons/io5";

export interface ThemeDefinition {
  /** Theme value passed to next-themes and matching the CSS class name. */
  value: string;
  /** Human-readable name shown in pickers. */
  label: string;
  /** Icon component for the sidebar theme picker. */
  icon: IconType;
  /** Extra Tailwind classes for the icon (accent color). */
  iconClass?: string;
  /** Decorative swatch trio `[background, accent, foreground]` for onboarding. */
  swatch: [string, string, string];
  /** Whether the theme is dark (drives dark-mode-aware components). */
  isDark: boolean;
}

/** All selectable themes, in display order. */
export const THEMES: ThemeDefinition[] = [
  { value: "system", label: "System", icon: FaGear, swatch: ["#71717a", "#a1a1aa", "#e4e4e7"], isDark: false },
  { value: "light", label: "Light", icon: FaSun, swatch: ["oklch(0.930 0.028 295)", "oklch(0.500 0.075 290)", "oklch(0.290 0.025 290)"], isDark: false },
  { value: "dark", label: "Dark", icon: FaMoon, swatch: ["oklch(0.225 0.018 285)", "oklch(0.745 0.070 285)", "oklch(0.900 0.018 285)"], isDark: true },
  { value: "amethyst", label: "Amethyst", icon: FaGem, iconClass: "text-purple-400", swatch: ["oklch(0.235 0.030 300)", "oklch(0.740 0.085 300)", "oklch(0.900 0.022 295)"], isDark: true },
  { value: "amethystoverloaded", label: "Amethyst+", icon: FaGem, iconClass: "text-purple-700", swatch: ["oklch(0.200 0.040 300)", "oklch(0.690 0.100 300)", "oklch(0.900 0.028 295)"], isDark: true },
  { value: "amethyst-dark", label: "Amethyst Dark", icon: FaGem, iconClass: "text-violet-300", swatch: ["oklch(0.145 0.012 285)", "oklch(0.700 0.045 285)", "oklch(0.870 0.014 285)"], isDark: true },
  { value: "amoled-black", label: "AMOLED", icon: IoColorPalette, iconClass: "text-teal-200", swatch: ["#000000", "oklch(0.800 0.060 200)", "oklch(0.905 0.008 230)"], isDark: true },
  { value: "pastel-blue", label: "Glacier", icon: FaPaintbrush, iconClass: "text-blue-300", swatch: ["oklch(0.925 0.035 235)", "oklch(0.510 0.075 240)", "oklch(0.300 0.028 250)"], isDark: false },
  { value: "pastel-blue-dark", label: "Glacier Dark", icon: FaPaintbrush, iconClass: "text-blue-400", swatch: ["oklch(0.260 0.024 252)", "oklch(0.800 0.065 228)", "oklch(0.915 0.016 240)"], isDark: true },
  { value: "pastel-orange", label: "Apricot", icon: FaPaintbrush, iconClass: "text-orange-300", swatch: ["oklch(0.940 0.040 65)", "oklch(0.520 0.085 48)", "oklch(0.310 0.032 45)"], isDark: false },
  { value: "pastel-orange-dark", label: "Apricot Dark", icon: FaPaintbrush, iconClass: "text-orange-400", swatch: ["oklch(0.245 0.016 52)", "oklch(0.820 0.070 58)", "oklch(0.920 0.020 70)"], isDark: true },
  { value: "pastel-purple", label: "Lavender", icon: FaPaintbrush, iconClass: "text-purple-300", swatch: ["oklch(0.930 0.032 300)", "oklch(0.520 0.075 295)", "oklch(0.300 0.030 290)"], isDark: false },
  { value: "pastel-purple-dark", label: "Lavender Dark", icon: FaPaintbrush, iconClass: "text-purple-400", swatch: ["oklch(0.245 0.022 300)", "oklch(0.810 0.068 300)", "oklch(0.915 0.018 300)"], isDark: true },
  { value: "pastel-green", label: "Sage", icon: FaPaintbrush, iconClass: "text-green-300", swatch: ["oklch(0.930 0.035 150)", "oklch(0.500 0.075 155)", "oklch(0.300 0.030 155)"], isDark: false },
  { value: "pastel-green-dark", label: "Sage Dark", icon: FaPaintbrush, iconClass: "text-green-400", swatch: ["oklch(0.245 0.020 155)", "oklch(0.810 0.070 155)", "oklch(0.915 0.018 150)"], isDark: true },
  { value: "rose", label: "Rosé", icon: FaHeart, iconClass: "text-rose-400", swatch: ["oklch(0.940 0.035 20)", "oklch(0.510 0.080 15)", "oklch(0.310 0.032 15)"], isDark: false },
  { value: "parchment", label: "Parchment", icon: FaBook, iconClass: "text-amber-700", swatch: ["oklch(0.925 0.045 85)", "oklch(0.490 0.065 60)", "oklch(0.300 0.032 65)"], isDark: false },
  { value: "ember", label: "Ember", icon: FaFire, iconClass: "text-orange-500", swatch: ["oklch(0.225 0.025 45)", "oklch(0.740 0.085 65)", "oklch(0.900 0.022 70)"], isDark: true },
];

/** Union of theme values. */
export type ThemeValue = (typeof THEMES)[number]["value"];

/**
 * Retired theme values mapped to the theme that now carries their look.
 *
 * "amoled" was a soft violet-black palette; it lives on as Amethyst Dark, and
 * the AMOLED name moved to a true-black theme under a new value. Keeping the
 * old value pointed at Amethyst Dark (rather than reusing it) means a stored
 * "amoled" — from this browser, another synced device, or an old backup —
 * always means the look its owner picked. Evergreen became Sage Dark; Nord
 * was folded into Glacier Dark, which also takes Blue Night's users.
 *
 * The pastel themes were renamed (Glacier, Apricot, Lavender, Sage) but kept
 * their `pastel-*` values, so those need no alias.
 */
export const LEGACY_THEME_ALIASES: Readonly<Record<string, string>> = {
  amoled: "amethyst-dark",
  evergreen: "pastel-green-dark",
  nord: "pastel-blue-dark",
  bluenight: "pastel-blue-dark",
};

/** Resolve a possibly-retired theme value to its current one. */
export function normalizeThemeValue(value: string | undefined): string | undefined {
  return value !== undefined && Object.prototype.hasOwnProperty.call(LEGACY_THEME_ALIASES, value)
    ? LEGACY_THEME_ALIASES[value]
    : value;
}

/**
 * `value` prop for next-themes ThemeProvider: maps each theme value to its
 * CSS class name. "system" is excluded — next-themes handles it natively.
 * Retired values map to their successor's class so they render correctly
 * before the stored value is rewritten (next-themes applies it pre-paint).
 */
export const THEME_CLASS_MAP: Record<string, string> = {
  ...Object.fromEntries(THEMES.filter((t) => t.value !== "system").map((t) => [t.value, t.value])),
  ...LEGACY_THEME_ALIASES,
};

/** Look up a theme definition (retired values resolve); undefined if unknown. */
export function getTheme(value: string | undefined): ThemeDefinition | undefined {
  const current = normalizeThemeValue(value);
  return THEMES.find((t) => t.value === current);
}

/**
 * Whether a theme value is dark. "system" resolves via the optional
 * `resolvedTheme` (from next-themes) when provided.
 */
export function isDarkTheme(theme: string | undefined, resolvedTheme?: string): boolean {
  const value = theme === "system" ? resolvedTheme : theme;
  return getTheme(value)?.isDark ?? false;
}
