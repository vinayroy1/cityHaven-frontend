"use client";
/**
 * Header bell: unread badge (polled every minute and on tab focus) and a drop-down with the latest
 * notifications (phones and desktop), linking to /dashboard/notifications for the full list.
 */
import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  useGetNotificationPageQuery,
  useGetUnreadCountQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  type ApiNotification,
  type NotificationCategory,
} from "@/features/notifications/api";
import { NotificationIcon, notificationTime } from "./notificationUi";

const TABS: Array<{ key: NotificationCategory | "ALL"; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "LEADS", label: "Leads" },
  { key: "BILLING", label: "Billing" },
];

const BELL_CLASS =
  "group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white/70 text-slate-600 shadow-2xs backdrop-blur-sm transition-all duration-200 hover:border-rose-300 hover:bg-rose-50/60 hover:text-rose-600 active:scale-95 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-rose-900/50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400";

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-950">
      {count > 9 ? "9+" : count}
    </span>
  );
}

export function NotificationRow({ n, onOpen, compact = false }: { n: ApiNotification; onOpen: (n: ApiNotification) => void; compact?: boolean }) {
  const unread = !n.readAt;
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full items-start gap-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60 ${compact ? "px-4 py-3" : "rounded-xl px-3 py-3 sm:px-4"} ${
        unread ? "bg-rose-50/50 dark:bg-rose-950/20" : ""
      }`}
    >
      <NotificationIcon category={n.category} type={n.type} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className={`line-clamp-1 text-sm ${unread ? "font-bold text-slate-900 dark:text-white" : "font-semibold text-slate-700 dark:text-slate-200"}`}>
            {n.title}
          </span>
          <span className="shrink-0 text-[11px] text-slate-400">{notificationTime(n.createdAt)}</span>
        </span>
        <span className={`mt-0.5 block text-xs text-slate-500 dark:text-slate-400 ${compact ? "line-clamp-2" : "line-clamp-3"}`}>{n.body}</span>
      </span>
      {unread && <span aria-label="Unread" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-600" />}
    </button>
  );
}

/** Marks read, then opens the notification's page (internal paths only). */
export function useOpenNotification() {
  const router = useRouter();
  const [markRead] = useMarkNotificationReadMutation();
  return React.useCallback(
    (n: ApiNotification) => {
      if (!n.readAt) void markRead(n.id);
      const link = n.link ?? (typeof n.data?.link === "string" ? n.data.link : null);
      if (link && /^\/(?!\/)/.test(link)) router.push(link);
    },
    [markRead, router],
  );
}

export function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<NotificationCategory | "ALL">("ALL");
  const { data: unread, refetch: refetchCount } = useGetUnreadCountQuery(undefined, { pollingInterval: 60_000, skipPollingIfUnfocused: true });
  // Fresh badge when the user comes back to the tab (polling pauses while it's hidden).
  React.useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refetchCount();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refetchCount]);
  const { data: page, isFetching } = useGetNotificationPageQuery(
    { limit: 8, category: tab === "ALL" ? undefined : tab },
    { skip: !open, refetchOnMountOrArgChange: true },
  );
  const [markAll, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();
  const openNotification = useOpenNotification();
  const total = unread?.total ?? 0;
  const label = total ? `Notifications, ${total} unread` : "Notifications";

  return (
    <>
      {/* Drop-down with the latest notifications, on phones and desktop alike. */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label={label} title="Notifications" className={BELL_CLASS}>
            <Bell className="h-4 w-4 transition-transform duration-200 group-hover:rotate-12" />
            <Badge count={total} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} collisionPadding={8}
          className="w-[calc(100vw-16px)] max-w-[380px] overflow-hidden rounded-2xl p-0">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <p className="text-sm font-bold text-slate-900 dark:text-white">Notifications</p>
            <button
              type="button"
              disabled={!total || markingAll}
              onClick={() => void markAll(tab === "ALL" ? undefined : tab)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:cursor-not-allowed disabled:text-slate-300 dark:text-rose-400 dark:disabled:text-slate-600"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          <div role="tablist" className="flex gap-1 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
            {TABS.map((t) => {
              const count = t.key === "ALL" ? total : (unread?.byCategory?.[t.key] ?? 0);
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {t.label}
                  {count > 0 && <span className={`text-[10px] ${active ? "opacity-80" : "text-rose-600"}`}>{count > 99 ? "99+" : count}</span>}
                </button>
              );
            })}
          </div>
          <div className="max-h-[min(420px,60vh)] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {isFetching && !page?.items.length ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex gap-3 px-4 py-3">
                  <span className="h-9 w-9 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-3 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                    <span className="block h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                  </span>
                </div>
              ))
            ) : page?.items.length ? (
              page.items.map((n) => (
                <NotificationRow
                  key={n.id}
                  n={n}
                  compact
                  onOpen={(x) => {
                    setOpen(false);
                    openNotification(x);
                  }}
                />
              ))
            ) : (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                  <Bell className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">You&apos;re all caught up</p>
                <p className="text-xs text-slate-500">New leads, credit and plan alerts will show up here.</p>
              </div>
            )}
          </div>
          <Link
            href="/dashboard/notifications"
            prefetch={false}
            onClick={() => setOpen(false)}
            className="block border-t border-slate-100 py-2.5 text-center text-xs font-bold text-rose-600 hover:bg-slate-50 dark:border-slate-800 dark:text-rose-400 dark:hover:bg-slate-800/60"
          >
            View all notifications
          </Link>
        </PopoverContent>
      </Popover>
    </>
  );
}
