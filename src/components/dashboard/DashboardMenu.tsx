"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ExternalLink, Loader2 } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { usePendingPath } from "@/components/common/NavigationProgress";
import { DASHBOARD_HOME, dashboardItemFor, type DashboardGroup, type DashboardItem } from "./dashboardNav";
import { useWarmSection } from "./useWarmSection";
import { countLabel } from "./useDashboardMenu";

type MenuProps = { groups: DashboardGroup[]; more: DashboardItem[]; newLeads: number; onNavigate?: () => void; /** Bigger rows, two per line. */ touch?: boolean };

/** Every dashboard section, grouped. Side menu on desktop; the same list in the phone sheet and on the phone dashboard. */
export function DashboardMenu({ groups, more, newLeads, onNavigate, touch = false }: MenuProps) {
  const pathname = usePathname() ?? "";
  const pending = usePendingPath();
  const warm = useWarmSection();
  const current = dashboardItemFor(pending ?? pathname)?.href;
  const [moreOpen, setMoreOpen] = React.useState(false);
  const showMore = moreOpen || more.some((i) => i.href === current);

  const row = (item: DashboardItem) => {
    const active = item.href === current;
    const count = item.badge === "leads" ? newLeads : 0;
    const Icon = active && pending ? Loader2 : item.icon;
    return (
      <li key={item.href} className="min-w-0">
        <Link
          href={item.href}
          // `true` loads the whole page ahead, not only up to its loading screen. These pages are the same for everyone and small.
          prefetch={true}
          onPointerEnter={() => warm(item.href)}
          onFocus={() => warm(item.href)}
          rel="nofollow"
          onNavigate={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex min-w-0 items-center gap-2.5 rounded-xl font-semibold transition",
            touch ? "min-h-12 border px-3 py-2 text-[13px] leading-tight" : "min-h-9 px-3 text-sm",
            active
              ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              : "border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800",
            touch && !active && "bg-white dark:bg-slate-900",
          )}
        >
          <Icon aria-hidden className={cn("h-[18px] w-[18px] shrink-0", active ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400", active && pending && "animate-spin")} />
          <span className="min-w-0 flex-1">{item.label}</span>
          {count > 0 && (
            <span className="shrink-0 rounded-full bg-rose-600 px-1.5 text-center text-[11px] font-bold leading-5 text-white" aria-label={`${count} new`}>
              {countLabel(count)}
            </span>
          )}
        </Link>
      </li>
    );
  };
  const list = cn(touch ? "grid grid-cols-2 gap-2" : "space-y-0.5");
  const title = "text-xs font-bold text-slate-500 dark:text-slate-400";

  return (
    <div className={touch ? "space-y-5" : "space-y-4"}>
      {!touch && <ul className={list}>{row(DASHBOARD_HOME)}</ul>}
      {groups.map((g) => (
        <div key={g.title}>
          <p className={cn(title, touch ? "mb-2 px-1" : "mb-1 px-3")}>{g.title}</p>
          <ul className={list}>{g.items.map(row)}</ul>
          {g.title === "My listings" && more.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={showMore}
                className={cn("flex w-full items-center justify-between rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800", touch ? "mt-1 min-h-11" : "mt-0.5 min-h-9")}
              >
                More listing types
                <ChevronDown aria-hidden className={cn("h-4 w-4 transition-transform", showMore && "rotate-180")} />
              </button>
              {showMore && <ul className={list}>{more.map(row)}</ul>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** Always-there way out of the dashboard. */
export function BackToSiteLink({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  return (
    <Link
      href="/"
      prefetch={false}
      onNavigate={onNavigate}
      className={cn("flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800", className)}
    >
      <ExternalLink aria-hidden className="h-[18px] w-[18px] shrink-0 text-slate-500" /> Awasio home page
    </Link>
  );
}
