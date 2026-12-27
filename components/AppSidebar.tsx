"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import {
  FaHome,
  FaProjectDiagram,
  FaCoffee,
  FaCalendarAlt,
  FaTable,
} from "react-icons/fa";
import { BsStars } from "react-icons/bs";
import { IoIosTimer } from "react-icons/io";
import { FaReadme, FaUser, FaChevronRight, FaGear, FaMagnifyingGlass, FaFileLines } from "react-icons/fa6";
import { THEMES, getTheme, type ThemeDefinition } from "@/lib/ThemeManager";
import { useTheme } from "next-themes";
import AccountAvatar from "./auth/AccountAvatar";
import { useAuth } from "@/hooks/useAuth";
import { usePathname, useRouter } from "next/navigation";
import { useConfig, type FeatureKey } from "@/hooks/useConfig";
import { useEffect, useCallback, useState, type JSX } from "react";
import { AmbienceMixer } from "./sidebar/AmbienceMixer";
import { Skeleton } from "./ui/skeleton";
import { VERSION } from "@/app/changelog/version";
import { useShortcutsDialog, useCommandPalette, SHORTCUTS } from "@/hooks/useShortcuts";
import { Kbd } from "@/components/ui/kbd";
import { FaRegKeyboard } from "react-icons/fa6";
import { useProjects } from "@/hooks/useProjects";
import { cn } from "@/lib/utils";
import { addMonths, addYears, differenceInDays, differenceInMonths, differenceInYears } from "date-fns";

export type NavItem = {
  title: string;
  url: string;
  icon: JSX.Element;
  feature?: FeatureKey;
};

/** Everyday destinations: always on screen. */
export const pinnedItems: NavItem[] = [
  { title: "Home", url: "/", icon: <FaHome /> },
  { title: "Focus", url: "/focus", icon: <IoIosTimer /> },
  { title: "Calendar", url: "/calendar", icon: <FaCalendarAlt />, feature: "calendar" },
  { title: "Projects", url: "/projects", icon: <FaProjectDiagram />, feature: "projects" },
  { title: "Notes", url: "/notes", icon: <FaFileLines />, feature: "notes" },
];

/** Occasional destinations: tucked under "More" until needed. */
export const moreItems: NavItem[] = [
  { title: "Focus Table", url: "/focus-table", icon: <FaTable /> },
  { title: "AI Chat", url: "/ai", icon: <BsStars />, feature: "aiChat" },
  { title: "Rewards", url: "/rewards", icon: <FaCoffee />, feature: "rewards" },
  { title: "Changelog", url: "/changelog", icon: <FaReadme /> },
  { title: "Settings", url: "/settings", icon: <FaGear /> },
];

const MORE_OPEN_KEY = "bitf.sidebar.more-open";

/** How many destinations the mobile dock shows before "More" takes over. */
const DOCK_SLOTS = 4;

/**
 * Navigation split shared by the sidebar and the mobile dock: which
 * destinations are switched on, which ones earn a dock tab, and which are
 * left for the "More" sheet.
 */
export function useNavItems() {
  const pathname = usePathname();
  const featureToggles = useConfig((s) => s.featureToggles);

  const visible = (list: NavItem[]) =>
    list.filter((item) => !item.feature || featureToggles[item.feature]);

  const pinned = visible(pinnedItems);
  const more = visible(moreItems);

  const isActive = (url: string) =>
    url === "/"
      ? pathname === "/"
      : pathname === url || pathname.startsWith(`${url}/`);

  const dock = pinned.slice(0, DOCK_SLOTS);
  const overflow = [...pinned.slice(DOCK_SLOTS), ...more];

  return { pinned, more, dock, overflow, isActive };
}

export function AppSidebar(): JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const ensureProjects = useProjects((s) => s.ensureLoaded);
  const { state: sidebarState, isMobile, setOpenMobile } = useSidebar();
  const { pinned, more, overflow, isActive } = useNavItems();

  // The configuration itself is loaded once by AppShell.
  useEffect(() => {
    void ensureProjects();
  }, [ensureProjects]);

  // Navigation used to pause the timer and resume it afterwards, because
  // links seemed dead while a session ran. The timer's per-second tick was an
  // urgent update at the app root, which kept interrupting the navigation
  // transition; ticks are now transitions themselves, so navigation no longer
  // touches the timer (a pause here would also split the saved session).
  const handleNavigation = useCallback(
    (url: string, event: React.MouseEvent) => {
      event.preventDefault();
      if (isMobile) setOpenMobile(false);
      if (pathname !== url) router.push(url);
    },
    [isMobile, pathname, router, setOpenMobile]
  );

  const activeInMore = more.some((item) => isActive(item.url));

  // "More" remembers how it was left, but always opens itself when the current
  // page lives inside it — a hidden active row would be disorienting.
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    let stored = false;
    try {
      stored = localStorage.getItem(MORE_OPEN_KEY) === "1";
    } catch {
      stored = false;
    }
    setMoreOpen(stored || activeInMore);
  }, [activeInMore]);

  const handleMoreOpenChange = (open: boolean) => {
    setMoreOpen(open);
    try {
      localStorage.setItem(MORE_OPEN_KEY, open ? "1" : "0");
    } catch {
      // Storage can be unavailable (private mode); navigation still works.
    }
  };

  const renderItem = (item: NavItem) => {
    const active = isActive(item.url);
    const shortcut = SHORTCUTS.find((s) => s.action === "nav" && s.href === item.url);
    const shortcutKey = shortcut ? shortcut.keys[0] : null;

    return (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton
          isActive={active}
          className={cn(
            "group/nav relative h-12 gap-3 rounded-xl px-3 text-[15px] transition-colors duration-150 md:h-9 md:gap-2.5 md:rounded-lg md:px-2.5 md:text-sm",
            "[&>svg]:size-[1.125rem] [&>svg]:shrink-0 md:[&>svg]:size-4",
            active
              ? "font-medium text-foreground data-[active=true]:bg-primary/12 data-[active=true]:hover:bg-primary/12 [&>svg]:text-primary"
              : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          )}
          onClick={(e) => handleNavigation(item.url, e)}
        >
          {active && (
            <span className="pointer-events-none absolute inset-y-1.5 -left-1 w-1 rounded-full bg-primary" />
          )}
          {item.icon}
          <span className="truncate">{item.title}</span>
          {shortcutKey && sidebarState !== "collapsed" && (
            <Kbd
              className={cn(
                "pointer-events-none ml-auto hidden transition-opacity duration-150 md:inline-flex",
                active ? "opacity-100" : "opacity-0 group-hover/nav:opacity-100"
              )}
            >
              {shortcutKey}
            </Kbd>
          )}
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar className="border-r-0">
      {/* ── Header: profile card ── */}
      <SidebarHeader className="p-3 pb-2">
        <UserConfigButton />
        <CommandButton />
      </SidebarHeader>

      {/* ── Navigation ── */}
      <SidebarContent className="gap-2 px-2 pb-2 md:px-3 md:pb-0">
        {/* On phones the dock already carries the everyday tabs, so the sheet
            only lists what is left, as a launcher grid. */}
        {isMobile ? (
          overflow.length > 0 && (
            <SidebarGroup className="p-0">
              <SidebarGroupContent>
                <ul className="grid grid-cols-3 gap-2">
                  {overflow.map((item) => {
                    const active = isActive(item.url);
                    return (
                      <li key={item.title}>
                        <a
                          href={item.url}
                          onClick={(e) => handleNavigation(item.url, e)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex h-20 touch-manipulation flex-col items-center justify-center gap-2 rounded-2xl px-2 text-center text-xs font-medium transition-[background-color,color,transform] active:scale-[0.97] motion-reduce:transition-none [&>svg]:size-5",
                            active
                              ? "bg-primary/12 text-foreground [&>svg]:text-primary"
                              : "bg-sidebar-accent/50 text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {item.icon}
                          <span className="line-clamp-2 leading-tight">{item.title}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        ) : (
          <SidebarGroup className="p-0">
            <SidebarGroupContent>
              <SidebarMenu className="gap-1 md:gap-0.5 md:pl-1">{pinned.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {!isMobile && more.length > 0 && (
          <Collapsible open={moreOpen} onOpenChange={handleMoreOpenChange}>
            <SidebarGroup className="p-0">
              <CollapsibleTrigger className="flex min-h-11 w-full touch-manipulation items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground/70 transition-[background-color,color,transform] hover:bg-sidebar-accent/60 hover:text-foreground active:scale-[0.98] motion-reduce:transition-none md:min-h-0 md:gap-1.5 md:rounded-lg md:px-2.5 md:py-1.5 md:text-[11px] md:hover:bg-transparent">
                <FaChevronRight
                  className={cn(
                    "size-2.5 transition-transform duration-200",
                    moreOpen && "rotate-90"
                  )}
                />
                More
                {!moreOpen && activeInMore && (
                  <span className="ml-1 size-1.5 rounded-full bg-primary" />
                )}
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarGroupContent className="pt-0.5">
                  <SidebarMenu className="gap-1 md:gap-0.5 md:pl-1">{more.map(renderItem)}</SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        )}

        {/* ── Ambience mixer ── */}
        <SidebarGroup
          data-vaul-no-drag
          className="mt-auto rounded-2xl bg-sidebar-accent/50 p-1.5 md:rounded-xl"
        >
          <SidebarGroupContent>
            <AmbienceMixer />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* ── Footer: theme, shortcuts, version ── */}
      <SidebarFooter className="p-3 pt-2">
        <div className="flex min-h-12 items-center justify-between rounded-2xl bg-sidebar-accent/50 px-2 py-1.5 md:min-h-0 md:rounded-xl">
          <div className="flex items-center gap-1">
            <ThemeIconButton />
            {!isMobile && <ShortcutsButton />}
          </div>
          <span className="select-none pr-1 font-mono text-[10px] tracking-wider text-muted-foreground/60">
            {VERSION}
          </span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

// ── Search-style button that opens the command palette ──

function CommandButton(): JSX.Element {
  const setPaletteOpen = useCommandPalette((s) => s.setPaletteOpen);
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <button
      type="button"
      onClick={() => {
        if (isMobile) setOpenMobile(false);
        setPaletteOpen(true);
      }}
      className="mt-1 flex h-11 w-full touch-manipulation items-center gap-2.5 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground md:h-8 md:gap-2 md:rounded-lg md:px-2.5 md:text-xs"
      title="Command palette (Ctrl+K)"
    >
      <FaMagnifyingGlass className="size-3.5 shrink-0 md:size-3" />
      <span className="flex-1 text-left">Search and commands</span>
      <Kbd className="hidden md:inline-flex">Ctrl K</Kbd>
    </button>
  );
}

// ── Keyboard shortcuts button that opens the help dialog ──

function ShortcutsButton(): JSX.Element {
  const setHelpOpen = useShortcutsDialog((s) => s.setHelpOpen);
  return (
    <Button
      variant="ghost"
      size="icon"
      className="group/kbd relative size-10 touch-manipulation rounded-xl hover:bg-background md:size-8 md:rounded-lg"
      title="Keyboard shortcuts (?)"
      onClick={() => setHelpOpen(true)}
    >
      <FaRegKeyboard className="size-3.5 transition-opacity group-hover/kbd:opacity-0" />
      <Kbd className="absolute inset-0 m-auto size-fit border-0 bg-transparent opacity-0 transition-opacity group-hover/kbd:opacity-100">
        ?
      </Kbd>
    </Button>
  );
}

// ── Theme icon button that opens a popover of theme options ──

function ThemeIcon({ theme: t }: { theme: ThemeDefinition }): JSX.Element {
  const Icon = t.icon;
  return <Icon className={cn("size-3.5", t.iconClass)} />;
}

const [systemTheme] = THEMES;
const themeGroups = [
  { label: "Dark themes", options: THEMES.filter((option) => option.isDark) },
  { label: "Light themes", options: THEMES.filter((option) => !option.isDark && option.value !== "system") },
];

function ThemeIconButton(): JSX.Element {
  const { setTheme, theme } = useTheme();
  const [currentTheme, setCurrentTheme] = useState<ThemeDefinition | null>(null);
  const [open, setOpen] = useState(false);
  const { isMobile } = useSidebar();

  useEffect(() => {
    const foundTheme = getTheme(theme);
    setCurrentTheme(foundTheme || systemTheme);
  }, [theme, setTheme]);

  if (!currentTheme) {
    return <Skeleton className="size-10 rounded-xl md:size-8 md:rounded-lg" />;
  }

  const trigger = (
    <Button
      variant="ghost"
      size="icon"
      className="size-10 touch-manipulation rounded-xl hover:bg-background md:size-8 md:rounded-lg"
      title="Change theme"
    >
      <ThemeIcon theme={currentTheme} />
    </Button>
  );

  const renderOption = (themeOption: ThemeDefinition) => (
    <button
      type="button"
      key={themeOption.value}
      aria-pressed={currentTheme.value === themeOption.value}
      onClick={() => {
        setTheme(themeOption.value);
        setOpen(false);
      }}
      className={cn(
        "flex min-h-11 w-full touch-manipulation items-center gap-2 rounded-xl px-2.5 text-left text-sm transition-[background-color,color,transform] active:scale-[0.98] motion-reduce:transition-none md:min-h-0 md:rounded-lg md:py-1.5",
        currentTheme.value === themeOption.value
          ? "bg-primary/12 font-medium text-foreground"
          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
      )}
    >
      <ThemeIcon theme={themeOption} />
      {themeOption.label}
    </button>
  );

  const themeOptions = (
    <div className="space-y-1.5">
      {renderOption(systemTheme)}
      <div className="grid grid-cols-2 gap-2 border-t pt-2">
        {themeGroups.map(({ label, options }) => (
          <div key={label} role="group" aria-label={label} className="min-w-0 space-y-0.5">
            <p aria-hidden="true" className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">{label}</p>
            {options.map(renderOption)}
          </div>
        ))}
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <MobileDrawer
        open={open}
        onOpenChange={setOpen}
        trigger={trigger}
        title="Choose theme"
        description="Change the app's colours without leaving your current page."
      >
        {themeOptions}
      </MobileDrawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent side="top" align="start" className="max-h-(--radix-popover-content-available-height) w-96 max-w-(--radix-popover-content-available-width) overflow-y-auto overscroll-contain rounded-xl p-1.5">
        {themeOptions}
      </PopoverContent>
    </Popover>
  );
}

const calculateAge = (dob: Date) => {
  const today = new Date();

  const years = differenceInYears(today, dob);
  const months = differenceInMonths(today, addYears(dob, years));
  const days = differenceInDays(today, addMonths(addYears(dob, years), months));
  return { years, months, days };
};

function UserConfigButton(): JSX.Element {
  const name = useConfig((s) => s.name);
  const dob = useConfig((s) => s.dob);
  // Only the first load: a later reload keeps the card that is already on screen.
  const loading = useConfig((s) => s.loadingConfig && s.name === "NULL");
  const user = useAuth((s) => s.user);
  const router = useRouter();
  const { isMobile, setOpenMobile } = useSidebar();

  const hasName = name && name !== "NULL" && name.trim() !== "";
  const hasDob = !!dob;
  const age = dob ? calculateAge(new Date(dob)) : null;

  if (loading) {
    return <Skeleton className="h-14 w-full rounded-xl" />;
  }

  // Profile, account and every preference live on the Settings page now;
  // the card is the way in.
  const openSettings = () => {
    if (isMobile) setOpenMobile(false);
    router.push("/settings");
  };

  const trigger = (
    <Button
      variant="ghost"
      onClick={openSettings}
      title="Profile and settings"
      className="h-14 w-full touch-manipulation justify-start gap-2.5 rounded-2xl bg-sidebar-accent/50 px-2.5 hover:bg-sidebar-accent md:rounded-xl"
    >
          {hasName || user ? (
            <AccountAvatar seed={name} className="size-9 shrink-0 shadow-sm" />
          ) : (
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-background shadow-xs">
              <FaUser className="size-3.5 text-muted-foreground" />
            </div>
          )}
          <div className="flex min-w-0 flex-col items-start text-left">
            {hasName || user ? (
              <span className="w-full truncate text-sm font-medium text-foreground">
                {hasName ? name : user?.name || "Connected"}
              </span>
            ) : (
              <span className="text-sm font-medium text-muted-foreground">
                Guest profile
              </span>
            )}
            {hasDob && age ? (
              <span className="w-full truncate font-mono text-[11px] text-muted-foreground">
                {age.years}y {age.months}m {age.days}d
              </span>
            ) : hasName ? (
              <span className="text-[11px] font-medium text-primary/80">
                Set date of birth
              </span>
            ) : (
              <span className="text-[11px] font-medium text-primary/80">
                Add your details
              </span>
            )}
          </div>
    </Button>
  );

  return trigger;
}
