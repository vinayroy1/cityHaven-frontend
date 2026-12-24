import { Bell, Home, ShieldCheck, UserRound, Zap, type LucideIcon } from "lucide-react";
import type { NotificationCategory } from "@/features/notifications/api";
import { DISPLAY_LOCALE } from "@/lib/locale";

const LEGACY_CATEGORY: Record<string, NotificationCategory> = {
  NEW_LEAD: "LEADS",
  LEAD_STATUS_UPDATE: "LEADS",
  SUBSCRIPTION_EXPIRY: "BILLING",
  PROPERTY_APPROVED: "LISTINGS",
  PROPERTY_REJECTED: "LISTINGS",
  KYC_STATUS_UPDATE: "ACCOUNT",
};

export const CATEGORY_UI: Record<NotificationCategory, { label: string; icon: LucideIcon; tone: string }> = {
  LEADS: { label: "Leads", icon: UserRound, tone: "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400" },
  BILLING: { label: "Credits & plans", icon: Zap, tone: "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400" },
  LISTINGS: { label: "Listings", icon: Home, tone: "bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400" },
  ACCOUNT: { label: "Account", icon: ShieldCheck, tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400" },
  GENERAL: { label: "General", icon: Bell, tone: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300" },
};

export const categoryOf = (category?: NotificationCategory, type?: string): NotificationCategory =>
  category ?? (type ? LEGACY_CATEGORY[type] : undefined) ?? "GENERAL";

export function NotificationIcon({ category, type }: { category?: NotificationCategory; type?: string }) {
  const ui = CATEGORY_UI[categoryOf(category, type)];
  const Icon = ui.icon;
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${ui.tone}`}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

/** "now", "5m", "3h", "2d", then a short date. */
export function notificationTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString(DISPLAY_LOCALE, { day: "numeric", month: "short" });
}
