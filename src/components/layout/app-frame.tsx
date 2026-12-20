"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BadgePercent, Bell, CalendarDays, CarFront, ChartLine, ChevronDown, CircleHelp, ClipboardList, KeyRound,
  LayoutGrid, LogOut, MapPin, Menu, Receipt, Search, Settings, UserRound, Users, X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { can } from "@/lib/auth/permissions";
import type { Role } from "@/generated/prisma/enums";
import { formatRelative, formatNamed } from "@/lib/format";
import type { NavItem } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { Logo } from "./logo";

const ICONS: Record<string, typeof LayoutGrid> = {
  LayoutGrid, CarFront, ClipboardList, CalendarDays, Users, BadgePercent, MapPin, KeyRound, ChartLine, Receipt,
  Search, Settings, CircleHelp, UserRound,
};

export type FrameUser = { name: string; email: string; role: Role };

export function AppFrame({
  user,
  mainNav,
  otherNav = [],
  children,
  searchAction = "/search",
  showNotifications = true,
}: {
  user: FrameUser;
  mainNav: NavItem[];
  otherNav?: NavItem[];
  children: ReactNode;
  searchAction?: string | null;
  showNotifications?: boolean;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawerOpen(false);
  }

  const visible = (items: NavItem[]) => items.filter((i) => can(user.role, i.permission));

  const sidebar = (
    <nav aria-label="Main navigation" className="flex h-full flex-col overflow-y-auto px-5 py-6">
      <div className="mb-8 flex items-center justify-between px-2">
        <Logo href={user.role === "CUSTOMER" ? "/portal" : "/dashboard"} />
        <button type="button" className="rounded-lg p-1.5 text-muted hover:bg-card-muted lg:hidden" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>
      <p className="mb-3 px-3 text-sm font-medium text-muted">Menu</p>
      <NavList items={visible(mainNav)} pathname={pathname} />
      {otherNav.length > 0 && (
        <>
          <hr className="my-6 border-line" />
          <p className="mb-3 px-3 text-sm font-medium text-muted">Other Menu</p>
          <NavList items={visible(otherNav)} pathname={pathname} />
        </>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-[17rem]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[17rem] border-r border-line bg-card lg:block">{sidebar}</aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} aria-hidden />
          <aside className="animate-fade-in absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] bg-card shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <header className="sticky top-0 z-20 border-b border-line bg-surface/85 backdrop-blur">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:h-[4.5rem] lg:px-8">
          <button type="button" className="rounded-xl p-2 text-ink hover:bg-card lg:hidden" onClick={() => setDrawerOpen(true)} aria-label="Open menu" aria-expanded={drawerOpen}>
            <Menu className="h-5 w-5" />
          </button>
          {searchAction ? <SearchBox action={searchAction} /> : <div className="flex-1" />}
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {showNotifications && <Notifications />}
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      <main id="main" className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}

function NavList({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? LayoutGrid;
        const active = pathname === item.href || (item.href !== "/portal" && pathname.startsWith(item.href + "/"));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-4 py-3 text-[0.95rem] font-medium transition-colors",
                active ? "bg-primary text-white shadow-md shadow-primary/25" : "text-ink/80 hover:bg-card-muted hover:text-ink",
              )}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SearchBox({ action }: { action: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      className="relative hidden max-w-md flex-1 sm:block"
      onSubmit={(e) => {
        e.preventDefault();
        const q = inputRef.current?.value.trim() ?? "";
        router.push(q ? `${action}?q=${encodeURIComponent(q)}` : action);
      }}
    >
      <label htmlFor="global-search" className="sr-only">
        Search
      </label>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink" aria-hidden />
      <input
        ref={inputRef}
        id="global-search"
        type="search"
        placeholder="Type here to search"
        className="h-11 w-full rounded-2xl border border-line bg-card pl-12 pr-16 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-lg border border-line px-1.5 py-0.5 text-xs text-muted md:block">Ctrl K</kbd>
    </form>
  );
}

type Notification = { id: string; message: string; createdAt: string; href: string | null };

function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setItems(data.items);
        const seen = Number(localStorage.getItem("webcar-notif-seen") ?? 0);
        setUnread(data.items.filter((n: Notification) => new Date(n.createdAt).getTime() > seen).length);
      })
      .catch(() => setItems([]));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          localStorage.setItem("webcar-notif-seen", String(Date.now()));
          setUnread(0);
        }}
        className="relative grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-ink hover:bg-card-muted"
        aria-label={`Notifications${unread ? ` (${unread} new)` : ""}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-red-500" aria-hidden />}
      </button>
      {open && (
        <div className="animate-fade-in absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-2 shadow-xl">
          <p className="px-3 py-2 text-sm font-semibold">Notifications</p>
          {items === null ? (
            <p className="px-3 py-4 text-sm text-muted">Loading…</p>
          ) : items.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">You are all caught up.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={n.href ?? "#"} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 hover:bg-card-muted">
                    <p className="text-sm text-ink">{n.message}</p>
                    <p className="mt-0.5 text-xs text-muted">{formatRelative(n.createdAt)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function UserMenu({ user }: { user: FrameUser }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const today = formatNamed(new Date(), { day: "numeric", month: "short" });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" });
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.name}`}
        className="flex items-center gap-2 rounded-full border border-line bg-card py-1 pl-1 pr-2 hover:bg-card-muted sm:pr-3"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary" aria-hidden>
          {initials}
        </span>
        <span className="hidden text-sm font-medium text-ink md:inline">Hello {user.name.split(" ")[0]}</span>
        <span className="hidden rounded-lg bg-card-muted px-2 py-0.5 text-xs font-semibold text-ink xl:inline">{today}</span>
        <ChevronDown className="h-4 w-4 text-muted" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="animate-fade-in absolute right-0 mt-2 w-60 rounded-2xl border border-line bg-card p-2 shadow-xl">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            <p className="mt-1 inline-block rounded-md bg-primary-soft px-1.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide text-primary">{user.role}</p>
          </div>
          <hr className="my-1 border-line" />
          <Link role="menuitem" href={user.role === "CUSTOMER" ? "/portal/profile" : "/settings"} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-card-muted">
            <Settings className="h-4 w-4" aria-hidden /> {user.role === "CUSTOMER" ? "My profile" : "Settings"}
          </Link>
          <button role="menuitem" type="button" onClick={logout} disabled={busy} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-card-muted">
            <LogOut className="h-4 w-4" aria-hidden /> {busy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
