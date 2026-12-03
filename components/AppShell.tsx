"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  GripVertical,
  History,
  Home,
  LogOut,
  MonitorPlay,
  Settings2,
  Target,
  Wallet,
} from "lucide-react";
import Logo from "@/components/Logo";

const NAV_ITEMS = [
  { href: "/home", label: "Dashboard", icon: Home },
  { href: "/surveys", label: "Surveys & Offers", icon: Target },
  { href: "/watch", label: "Watch", icon: MonitorPlay },
  { href: "/history", label: "History", icon: History },
  { href: "/withdraw", label: "Wallet", icon: Wallet },
];

const SIDEBAR_KEY = "playhub4u-sidebar";
const SIDEBAR_EVENT = "playhub4u-sidebar-change";

let memorySidebarPref = "expanded";

function readSidebarPref(): string {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) ?? memorySidebarPref;
  } catch {
    return memorySidebarPref;
  }
}

function writeSidebarPref(next: "collapsed" | "expanded") {
  memorySidebarPref = next;
  try {
    window.localStorage.setItem(SIDEBAR_KEY, next);
  } catch {
    // localStorage may be unavailable in private mode; memory fallback keeps toggling
  }
  window.dispatchEvent(new Event(SIDEBAR_EVENT));
}

function subscribeSidebar(onChange: () => void) {
  window.addEventListener(SIDEBAR_EVENT, onChange);
  return () => window.removeEventListener(SIDEBAR_EVENT, onChange);
}

export default function AppShell({
  username,
  balance,
  loading = false,
  onLogout,
  children,
}: {
  username?: string | null;
  balance?: number | null;
  loading?: boolean;
  onLogout?: () => void | Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const sidebarPref = useSyncExternalStore(
    subscribeSidebar,
    readSidebarPref,
    () => memorySidebarPref
  );
  const collapsed = sidebarPref === "collapsed";

  const toggleSidebar = () => {
    writeSidebarPref(collapsed ? "expanded" : "collapsed");
  };

  async function signOut() {
    if (onLogout) {
      await onLogout();
      return;
    }
    try {
      await fetch("/api/auth", { method: "DELETE" });
    } finally {
      router.push("/login");
    }
  }

  const displayName = username || "there";
  const avatar = (username || "P").slice(0, 1).toUpperCase();

  return (
    <div className="app-backdrop min-h-screen overflow-x-hidden bg-canvas p-0 text-text lg:overflow-x-visible lg:p-7 xl:p-10">
      <div className="app-frame relative mx-auto flex min-h-screen max-w-[1500px] flex-col overflow-x-hidden lg:h-[calc(100vh-3.5rem)] lg:min-h-0 lg:flex-row lg:overflow-hidden lg:rounded-[1.75rem] lg:border lg:border-frame-border lg:p-3 xl:h-[calc(100vh-5rem)]">
        <aside
          className={`relative hidden shrink-0 flex-col rounded-[1.35rem] border border-white/5 bg-sidebar p-4 transition-[width] duration-300 ease-out lg:flex ${
            collapsed ? "w-20" : "w-60"
          }`}
        >
          <div
            className={`flex min-h-12 items-center py-1 ${
              collapsed ? "justify-center" : "px-2"
            }`}
          >
            <Logo compact={collapsed} href="/home" />
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="sidebar-grip group absolute -right-3 top-1/2 z-20 flex -translate-y-1/2 items-center overflow-hidden rounded-full border border-primary-border bg-surface-glass text-text-muted shadow-float backdrop-blur-xl"
          >
            <span className="grid size-8 shrink-0 place-items-center">
              <GripVertical className="size-3.5 transition-transform duration-300 group-hover:scale-110" />
            </span>
            <span className="sidebar-grip-label whitespace-nowrap pr-3 text-[10px] font-semibold text-primary-soft">
              {collapsed ? "Open menu" : "Collapse menu"}
            </span>
          </button>

          <nav className="mt-7 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={`relative flex h-11 w-full items-center rounded-xl text-xs font-medium transition ${
                    collapsed ? "justify-center px-0" : "gap-3 px-3.5"
                  } ${
                    active
                      ? "nav-active text-text"
                      : "text-text-muted hover:bg-white-subtle hover:text-text"
                  }`}
                >
                  <Icon className="size-4.5" />
                  {!collapsed && (
                    <span className="whitespace-nowrap">{item.label}</span>
                  )}
                  {item.href === "/surveys" && (
                    <span
                      className={`size-1.5 rounded-full bg-primary shadow-glow ${
                        collapsed
                          ? "absolute right-2.5 top-2.5"
                          : "ml-auto"
                      }`}
                    >
                      <span className="sr-only">Popular</span>
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto space-y-1.5 border-t border-border pt-4">
            <Link
              href="/withdraw"
              title={collapsed ? "Settings" : undefined}
              className={`flex h-11 w-full items-center rounded-xl text-xs text-text-muted hover:bg-white-subtle hover:text-text ${
                collapsed ? "justify-center" : "gap-3 px-3.5"
              }`}
            >
              <Settings2 className="size-4.5" />
              {!collapsed && <span>Settings</span>}
            </Link>
            <button
              type="button"
              onClick={signOut}
              title={collapsed ? "Sign out" : undefined}
              className={`flex h-11 w-full items-center rounded-xl text-xs text-text-muted hover:bg-white-subtle hover:text-text ${
                collapsed ? "justify-center" : "gap-3 px-3.5"
              }`}
            >
              <LogOut className="size-4.5" />
              {!collapsed && <span>Sign out</span>}
            </button>
          </div>

          <Link
            href="/profile"
            aria-label="View profile"
            title={collapsed ? "View profile" : undefined}
            className={`mt-4 block rounded-xl border transition ${
              collapsed ? "p-2" : "p-3"
            } ${
              pathname === "/profile"
                ? "border-primary-border bg-primary-subtle"
                : "border-border bg-white-subtle hover:border-border-strong"
            }`}
          >
            <div
              className={`flex items-center ${
                collapsed ? "justify-center" : "gap-3"
              }`}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary-soft">
                <span className="font-display text-xs font-semibold">
                  {avatar}
                </span>
              </span>
              {!collapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">
                      {username || "Member account"}
                    </p>
                    <p className="truncate text-[9px] text-text-dim">
                      {pathname === "/profile"
                        ? "Viewing profile"
                        : "Verified member"}
                    </p>
                  </div>
                  <ChevronRight className="size-3.5 shrink-0 text-text-dim" />
                </>
              )}
            </div>
          </Link>
        </aside>

        <div className="contents min-w-0 lg:block lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <header className="fixed inset-x-0 top-0 z-40 flex h-19 items-center justify-between gap-3 border-b border-frame-border bg-canvas-glass px-4 backdrop-blur-xl md:px-6 lg:static lg:z-auto lg:h-auto lg:border-0 lg:bg-transparent lg:px-7 lg:py-5 lg:backdrop-blur-none">
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-medium tracking-tight md:text-2xl">
                Welcome,{" "}
                <span className="text-primary-soft">{displayName}</span>
              </h1>
              <p className="mt-1 hidden text-[10px] text-text-muted sm:block">
                Here&rsquo;s your rewards overview for today
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/history"
                aria-label="Recent activity"
                className="grid size-10 place-items-center rounded-full bg-sidebar text-text-muted hover:text-text"
              >
                <Bell className="size-4" />
              </Link>
              <Link
                href="/withdraw"
                aria-label="Account settings"
                className="hidden size-10 place-items-center rounded-full bg-sidebar text-text-muted hover:text-text sm:grid"
              >
                <Settings2 className="size-4" />
              </Link>
              <span className="flex h-10 items-center gap-2 rounded-full bg-sidebar px-3.5 text-xs font-semibold lg:hidden">
                <Wallet className="size-3.5 text-primary-soft" />
                <span className="font-display tabular-nums">
                  {loading || balance == null
                    ? "₹—"
                    : `₹${Number(balance).toFixed(2)}`}
                </span>
              </span>
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                title="Sign out"
                className="grid size-10 place-items-center rounded-xl text-text-muted hover:bg-white-subtle hover:text-danger-soft lg:hidden"
              >
                <LogOut className="size-5" />
              </button>
              <Link
                href="/withdraw"
                className="hidden h-10 items-center gap-2 rounded-full bg-sidebar px-3.5 text-xs font-semibold lg:flex"
              >
                <Wallet className="size-3.5 text-primary-soft" />
                <span className="font-display tabular-nums">
                  {loading || balance == null
                    ? "₹—"
                    : `₹${Number(balance).toFixed(2)}`}
                </span>
              </Link>
            </div>
          </header>

          <main className="min-w-0 px-4 pb-28 pt-[5.75rem] md:px-6 lg:px-7 lg:pb-7 lg:pt-4">
            {children}
          </main>
        </div>
      </div>

      <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-2xl border border-border bg-surface-glass p-1.5 shadow-float backdrop-blur-xl lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-13 flex-col items-center justify-center gap-1 rounded-xl text-[9px] font-semibold transition ${
                active
                  ? "bg-primary-subtle text-primary-soft"
                  : "text-text-dim"
              }`}
            >
              <Icon className="size-4.5" />
              {item.label.replace(" & Offers", "")}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
