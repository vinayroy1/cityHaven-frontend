"use client";

/**
 * Organic signups: who signed up on their own, where they came from (UTM / referrer / landing page),
 * what they were trying to do, and how far they got, so the team can call people who dropped off.
 */
import { architectProfilePath } from "@/features/architect/options";
import { AdminSelect } from "@/features/admin/ui";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { interiorProfilePath } from "@/lib/interiors/profileUrl";
import { cityDetailPath } from "@/lib/seo/countryPath";
import { ExternalLink, Loader2, Mail, MessageCircle, Monitor, Phone, RefreshCw, Search, Smartphone } from "lucide-react";
import { adminApi, type AdminSignup, type AdminSignupsResponse, type SignupStage } from "@/features/admin/api";
import { cn } from "@/lib/utils";
import { PendingSignups } from "./PendingSignups";
import { telHref } from "@/lib/money";
import { DISPLAY_LOCALE } from "@/lib/locale";

const STAGES: { id: SignupStage; label: string; hint: string; tone: string }[] = [
  { id: "SIGNED_UP_ONLY", label: "Signed up only", hint: "Did nothing after signup", tone: "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200" },
  { id: "ENGAGED", label: "Browsing", hint: "Unlocked contacts / booked visits, no listing", tone: "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200" },
  { id: "IN_PROGRESS", label: "Listing not live", hint: "Started a listing but it isn't live", tone: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200" },
  { id: "PUBLISHED", label: "Live listing", hint: "Has at least one live listing", tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200" },
];
const STAGE = Object.fromEntries(STAGES.map((s) => [s.id, s]));

const SOURCE_LABEL: Record<string, string> = {
  SIGNUP_FORM: "Signup form",
  GOOGLE: "Google sign-in",
  CONTACT_UNLOCK: "While unlocking a contact",
  SCHEDULE_VISIT: "While booking a visit",
  LEGACY_SELF: "Self signup (before tracking)",
  ASSISTED: "Created by staff",
  STAFF_INVITE: "Staff account",
  IMPORTED: "Imported / seeded",
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(DISPLAY_LOCALE, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

function progress(u: AdminSignup) {
  const l = u.listings;
  const parts: string[] = [];
  if (l.properties) parts.push(`${l.properties} propert${l.properties > 1 ? "ies" : "y"} (${l.propertiesLive} live)`);
  if (l.business) parts.push(`${l.business} business listing${l.business > 1 ? "s" : ""} (${l.businessLive} live)`);
  if (l.projects) parts.push(`${l.projects} project${l.projects > 1 ? "s" : ""}`);
  if (l.flatmate) parts.push("flatmate profile");
  if (u.activity.unlocks) parts.push(`${u.activity.unlocks} contact unlock${u.activity.unlocks > 1 ? "s" : ""}`);
  if (u.activity.visits) parts.push(`${u.activity.visits} visit${u.activity.visits > 1 ? "s" : ""} booked`);
  return parts.length ? parts.join(" · ") : "No activity yet";
}

type ListingItem = NonNullable<AdminSignup["listingItems"]>[number];

/** Public page of each kind of listing, so staff see it exactly as customers do. */
const LISTING_LINK: Record<ListingItem["kind"], { label: string; href: (it: ListingItem) => string | null }> = {
  PROPERTY: { label: "Property", href: (it) => `/properties/${it.id}` },
  STAY: { label: "Stay", href: (it) => (it.slug ? `/stays/${it.slug}` : null) },
  PROJECT: { label: "Project", href: (it) => (it.slug ? `/new-projects/${it.slug}` : null) },
  FLATMATE: { label: "Flatmate", href: (it) => (it.slug ? `/flatmates/${it.slug}` : null) },
  INTERIOR: { label: "Interior studio", href: (it) => (it.slug ? interiorProfilePath({ slug: it.slug, primaryCity: it.city, countryCode: it.countryCode }) : null) },
  CONSTRUCTION: { label: "Construction", href: (it) => (it.slug ? cityDetailPath("/construction-companies", it.city, it.slug, it.countryCode) : null) },
  PANDIT: { label: "Pandit", href: (it) => (it.slug ? cityDetailPath("/pandit-vastu", it.city, it.slug, it.countryCode) : null) },
  ARCHITECT: { label: "Architect", href: (it) => (it.slug && it.city ? architectProfilePath({ slug: it.slug, city: it.city, countryCode: it.countryCode }) : null) },
};

export default function AdminSignupsPage() {
  const [days, setDays] = useState(7);
  const [type, setType] = useState("organic");
  const [stage, setStage] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<AdminSignupsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.listSignups({ days, type, stage: stage || undefined, q: query || undefined }));
    } catch (e) {
      setError((e as { message?: string })?.message || "Couldn't load signups");
    } finally {
      setLoading(false);
    }
  }, [days, type, stage, query]);

  /** Next page of 100: appends accounts and adds their stage / source counts to the loaded totals. */
  const loadMore = async () => {
    if (!data || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await adminApi.listSignups({ days, type, stage: stage || undefined, q: query || undefined, page: data.page + 1 });
      const add = (a: Record<string, number>, b: Record<string, number>) =>
        Object.entries(b).reduce((acc, [k, n]) => ({ ...acc, [k]: (acc[k] ?? 0) + n }), { ...a });
      setData({
        ...next,
        items: [...data.items, ...next.items],
        summary: { total: next.summary.total, byStage: add(data.summary.byStage, next.summary.byStage), bySource: add(data.summary.bySource, next.summary.bySource) },
      });
    } catch (e) {
      setError((e as { message?: string })?.message || "Couldn't load more signups");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on filter change
    void load();
  }, [load]);

  const summary = data?.summary;
  const sources = Object.entries(summary?.bySource ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Signups</h1>
          <p className="text-sm text-slate-500">Who signed up, where they came from, and who dropped off. Call them while they&apos;re still interested.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
          {[["organic", "Organic"], ["backend", "Staff / imported"], ["all", "All"]].map(([v, l]) => (
            <button key={v} type="button" onClick={() => setType(v)} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", type === v ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "text-slate-600 dark:text-slate-300")}>
              {l}
            </button>
          ))}
        </div>
        <AdminSelect
          aria-label="Period"
          value={days}
          onChange={(v) => setDays(Number(v))}
          className="w-auto min-w-36"
          options={[[1, "Last 24 hours"], [7, "Last 7 days"], [30, "Last 30 days"], [90, "Last 90 days"], [365, "Last year"]].map(([v, l]) => ({ value: v, label: l }))}
        />
        <AdminSelect
          aria-label="Stage"
          value={stage}
          onChange={setStage}
          className="w-auto min-w-36"
          options={[{ value: "", label: "All stages" }, { value: "DROPPED", label: "Dropped off (no live listing)" }, ...STAGES.map((s) => ({ value: s.id, label: s.label }))]}
        />
        <form onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }} className="relative w-full sm:w-auto">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" className="h-9 w-full max-w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        </form>
      </div>

      <PendingSignups days={days} query={query} />

      {/* Summary */}
      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Signups</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{summary.total.toLocaleString(DISPLAY_LOCALE)}</p>
            {data && data.hasMore && <p className="text-[11px] text-slate-400">Stage counts: first {data.page * data.pageSize} loaded</p>}
          </div>
          {STAGES.map((s) => (
            <button key={s.id} type="button" onClick={() => setStage(stage === s.id ? "" : s.id)} title={s.hint} className={cn("rounded-xl border p-3 text-left dark:border-slate-800", stage === s.id ? "border-slate-900 dark:border-white" : "border-slate-200 bg-white dark:bg-slate-900")}>
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{summary.byStage[s.id] ?? 0}</p>
            </button>
          ))}
        </div>
      )}
      {sources.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-slate-500">Came from:</span>
          {sources.map(([s, n]) => (
            <span key={s} className="max-w-full break-all rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">{s} · {n}</span>
          ))}
        </div>
      )}

      {/* List */}
      {loading && !data ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
      ) : error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</p>
      ) : !data?.items.length ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">No signups match these filters.</p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((u) => {
            const st = STAGE[u.stage];
            const wa = u.phone?.replace(/\D/g, "").slice(-10);
            return (
              <li key={u.id} className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words font-bold text-slate-900 dark:text-white [overflow-wrap:anywhere]">{u.name || "No name"}</p>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", st?.tone)}>{st?.label}</span>
                      <span className="text-xs text-slate-400">#{u.id}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Signed up {fmt(u.createdAt)} · {SOURCE_LABEL[u.signupSource] ?? u.signupSource}
                      {u.lastLogin ? ` · last login ${fmt(u.lastLogin)}` : ""}
                    </p>
                  </div>
                  <div className="flex min-w-0 max-w-full flex-wrap gap-2">
                    {u.phone && (
                      <>
                        <a href={telHref(wa)} className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white hover:bg-emerald-700"><Phone className="h-3.5 w-3.5" /> {u.phone}</a>
                        <a href={`https://wa.me/91${wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-300 px-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
                      </>
                    )}
                    {u.email && (
                      <a href={`mailto:${u.email}`} title={u.email} className="inline-flex h-8 min-w-0 max-w-full items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><Mail className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{u.email}</span></a>
                    )}
                  </div>
                </div>

                <dl className="mt-3 grid min-w-0 [&>div]:min-w-0 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div><dt className="text-slate-400">Came from</dt><dd className="break-words font-semibold text-slate-800 dark:text-slate-200 [overflow-wrap:anywhere]">{u.source}{u.utm?.medium ? ` / ${u.utm.medium}` : ""}{u.utm?.campaign ? ` · ${u.utm.campaign}` : ""}</dd></div>
                  <div><dt className="text-slate-400">Landed on</dt><dd className="truncate font-mono text-slate-700 dark:text-slate-300" title={u.landingPage ?? ""}>{u.landingPage ?? "—"}</dd></div>
                  <div><dt className="text-slate-400">Wanted to</dt><dd className="break-words font-semibold text-slate-800 dark:text-slate-200 [overflow-wrap:anywhere]">{u.intent ?? "—"}</dd></div>
                  <div><dt className="text-slate-400">Device</dt><dd className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">{u.device === "Mobile" ? <Smartphone className="h-3.5 w-3.5" /> : u.device ? <Monitor className="h-3.5 w-3.5" /> : null}{u.device ?? "—"}</dd></div>
                </dl>
                <p className="mt-2 break-words text-xs text-slate-600 dark:text-slate-400"><span className="text-slate-400">Progress: </span>{progress(u)} · {u.credits} credits</p>
                {!!u.listingItems?.length && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {u.listingItems.map((it) => {
                      // A kind the backend added before this page knew it: skip it rather than break the page.
                      const link = LISTING_LINK[it.kind] as (typeof LISTING_LINK)[ListingItem["kind"]] | undefined;
                      const href = link?.href(it);
                      if (!link) return null;
                      if (!href) return null;
                      return (
                        <Link
                          key={`${it.kind}-${it.id}`}
                          href={href}
                          target="_blank"
                          className="inline-flex max-w-full items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-indigo-950/40"
                        >
                          {link.label} #{it.id}
                          {it.status && <span className="text-slate-400">· {it.status.replace(/_/g, " ").toLowerCase()}</span>}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {data && data.items.length > 0 && (
        <div className="flex flex-col items-center gap-2 pb-4 text-xs text-slate-500">
          <span>Showing {data.items.length.toLocaleString(DISPLAY_LOCALE)} of {data.summary.total.toLocaleString(DISPLAY_LOCALE)}{stage ? " (stage filter applies to loaded accounts)" : ""}</span>
          {data.hasMore && (
            <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200">
              {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />} Load 100 more
            </button>
          )}
        </div>
      )}
    </div>
  );
}
