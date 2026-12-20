import type { Permission } from "@/lib/auth/permissions";

export type NavItem = { href: string; label: string; icon: string; permission: Permission };

export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutGrid", permission: "dashboard:view" },
  { href: "/vehicles", label: "Vehicles", icon: "CarFront", permission: "vehicles:view" },
  { href: "/reservations", label: "Reservations", icon: "ClipboardList", permission: "reservations:view" },
  { href: "/calendar", label: "Calendar", icon: "CalendarDays", permission: "reservations:view" },
  { href: "/customers", label: "Customers", icon: "Users", permission: "customers:view" },
  { href: "/deals", label: "Deals", icon: "BadgePercent", permission: "deals:view" },
  { href: "/tracking", label: "Tracking", icon: "MapPin", permission: "tracking:view" },
  { href: "/rentals", label: "Active Rentals", icon: "KeyRound", permission: "rentals:manage" },
  { href: "/statistics", label: "Statistics", icon: "ChartLine", permission: "statistics:view" },
  { href: "/transactions", label: "Transactions", icon: "Receipt", permission: "transactions:view" },
];

export const OTHER_NAV: NavItem[] = [
  { href: "/search", label: "Search", icon: "Search", permission: "dashboard:view" },
  { href: "/settings", label: "Settings", icon: "Settings", permission: "dashboard:view" },
  { href: "/help", label: "Help Center", icon: "CircleHelp", permission: "dashboard:view" },
];

export const PORTAL_NAV: NavItem[] = [
  { href: "/portal", label: "My Dashboard", icon: "LayoutGrid", permission: "portal:use" },
  { href: "/cars", label: "Browse Cars", icon: "CarFront", permission: "portal:use" },
  { href: "/portal/reservations", label: "My Reservations", icon: "ClipboardList", permission: "portal:use" },
  { href: "/portal/payments", label: "Payments", icon: "Receipt", permission: "portal:use" },
  { href: "/portal/profile", label: "Profile", icon: "UserRound", permission: "portal:use" },
];
