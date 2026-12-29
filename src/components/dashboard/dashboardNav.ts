import {
  BadgeCheck, Bell, Building2, FileText, Flame, HardHat, Heart, Hotel, Inbox, LayoutDashboard,
  Paintbrush, PencilRuler, Send, Settings, User, Users, UsersRound, type LucideIcon,
} from "lucide-react";
import type { BusinessKind } from "@/components/myListings/useMyBusinessListings";

/**
 * The one list of dashboard sections. The desktop side menu, the phone "All sections" sheet, the header's
 * account menu and the bottom bar's Menu all read it, so a section has the same name and place everywhere.
 */
export type DashboardItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Which live count to show beside it. */
  badge?: "leads";
  /** Public page of the feature: the item is left out where the site country doesn't offer it. */
  feature?: string;
  /** Business profile type: listed directly when the person has one, otherwise under "More listing types". */
  kind?: BusinessKind | "advisor";
};
export type DashboardGroup = { title: string; items: DashboardItem[] };

export const DASHBOARD_HOME: DashboardItem = { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard };

export const CUSTOMER_ITEMS: DashboardItem[] = [
  { label: "Leads", href: "/dashboard/leads", icon: Inbox, badge: "leads" },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
];

export const LISTING_ITEMS: DashboardItem[] = [
  { label: "Properties", href: "/dashboard/properties", icon: Building2 },
  { label: "Flatmates & rooms", href: "/dashboard/flatmates", icon: Users, feature: "/flatmates" },
  { label: "Hotels & stays", href: "/dashboard/stays", icon: Hotel, feature: "/stays" },
];

export const BUSINESS_ITEMS: DashboardItem[] = [
  { label: "Interiors", href: "/dashboard/interior-profile", icon: Paintbrush, kind: "interior", feature: "/interior-designers" },
  { label: "Construction", href: "/dashboard/construction-profile", icon: HardHat, kind: "construction", feature: "/construction-companies" },
  { label: "Architect", href: "/dashboard/architect-profile", icon: PencilRuler, kind: "architect", feature: "/architects" },
  { label: "Pandit & Vastu", href: "/dashboard/pandit-profile", icon: Flame, kind: "pandit", feature: "/pandit-vastu" },
  { label: "Agent profile", href: "/dashboard/advisor-profile", icon: BadgeCheck, kind: "advisor", feature: "/agents" },
];

export const ACTIVITY_ITEMS: DashboardItem[] = [
  { label: "Saved homes", href: "/dashboard/favorites", icon: Heart },
  { label: "My enquiries", href: "/dashboard/enquiries", icon: Send },
];

export const ACCOUNT_ITEMS: DashboardItem[] = [
  { label: "My details", href: "/dashboard/profile", icon: User },
  { label: "Documents", href: "/dashboard/documents", icon: FileText },
  { label: "Team", href: "/dashboard/organization", icon: UsersRound },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

const ALL_ITEMS = [DASHBOARD_HOME, ...CUSTOMER_ITEMS, ...LISTING_ITEMS, ...BUSINESS_ITEMS, ...ACTIVITY_ITEMS, ...ACCOUNT_ITEMS];

const within = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** The menu section a dashboard address belongs to. */
export function dashboardItemFor(path: string): DashboardItem | undefined {
  return ALL_ITEMS.filter((i) => within(path, i.href)).sort((a, b) => b.href.length - a.href.length)[0];
}

/**
 * Where "back" goes: always one level up, never "the previous page". Going by history sent people round in
 * circles (list → listing → "all listings" → back → listing).
 */
export function dashboardParent(path: string): { label: string; href: string } | null {
  if (path === DASHBOARD_HOME.href || !path.startsWith("/dashboard/")) return null;
  const item = dashboardItemFor(path);
  if (!item || item.href === DASHBOARD_HOME.href || path === item.href) return { label: DASHBOARD_HOME.label, href: DASHBOARD_HOME.href };
  return { label: item.label, href: item.href };
}
