"use client";

/**
 * Owner leads: are our listers getting contacted? One row per lister (live listings or leads in the period)
 * with View Contact unlocks, call / WhatsApp taps, enquiries and visits, plus the overall picture on top:
 * how many listers got at least one lead, by listing type, and per day. "No leads" lists who to call.
 */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, Download, Loader2, Mail, MessageCircle, Phone, RefreshCw, Search, X } from "lucide-react";
import { AdminSelect } from "@/features/admin/ui";
import {
  adminApi,
  type OwnerLeadKind,
  type OwnerLeadRow,
  type OwnerLeadsDetail,
  type OwnerLeadsParams,
  type OwnerLeadsResponse,
} from "@/features/admin/api";
import { cn } from "@/lib/utils";
import { telHref } from "@/lib/money";
import { DISPLAY_LOCALE } from "@/lib/locale";

const KIND_LABEL: Record<OwnerLeadKind, string> = {
  PROPERTY: "Property",
  PROJECT: "Project",
  STAY: "Stay",
  FLATMATE: "Flatmate",
  ADVISOR: "Advisor",
  ARCHITECT: "Architect",
  CONSTRUCTION: "Construction",
  PANDIT: "Pandit",
  INTERIOR: "Interior",
};

const TYPE_LABEL: Record<string, string> = {
  UNLOCK: "View contact",
  CALL_CLICK: "Call tap",
  WHATSAPP_CLICK: "WhatsApp tap",
  ENQUIRY: "Enquiry",
  VISIT: "Visit booked",
};

const PERIODS: [number, string][] = [
  [7, "Last 7 days"],
  [30, "Last 30 days"],
  [90, "Last 90 days"],
  [365, "Last year"],
  [0, "Custom dates"],
];

const n = (v: number) => v.toLocaleString(DISPLAY_LOCALE);
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(DISPLAY_LOCALE, { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Kolkata" }) : "—";
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString(DISPLAY_LOCALE, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
const realPhone = (p: string | null) => (p && !/^(g_|m_|staff-)/.test(p) ? p : null);

function listingHref(kind: OwnerLeadKind, id: number) {
  if (kind === "PROPERTY") return `/properties/${id}`;
  return null;
}

export default function AdminOwnerLeadsPage() {
  const [days, setDays] = useState(30);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [city, setCity] = useState("");
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "zero" | "with">("all");
  const [data, setData] = useState<OwnerLeadsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const params = useCallback((): OwnerLeadsParams => {
    const custom = days === 0 && from;
    return {
      ...(custom ? { from, to: to || undefined } : { days: days || 30 }),
      kind: kind || undefined,
      city: city || undefined,
      q: q || undefined,
      show,
    };
  }, [days, from, to, kind, city, q, show]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.ownerLeads(params()));
    } catch (e) {
      setError((e as { message?: string })?.message || "Couldn't load owner leads");
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on filter change
    void load();
  }, [load]);

  const loadMore = async () => {
    if (!data || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await adminApi.ownerLeads({ ...params(), page: data.page + 1 });
      setData({ ...data, rows: [...data.rows, ...next.rows], page: next.page });
    } catch (e) {
      toast.error((e as { message?: string })?.message || "Couldn't load more");
    } finally {
      setLoadingMore(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = await adminApi.ownerLeads({ ...params(), export: 1 });
      const head = ["User ID", "Name", "Phone", "Email", "Listing types", "City", "Live listings", "Leads", "View contact", "Call taps", "WhatsApp taps", "Enquiries", "Visits", "Last lead (period)", "Last lead (ever)", "Joined"];
      const esc = (v: unknown) => {
        const s = v === null || v === undefined ? "" : String(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = all.rows.map((r) =>
        [r.userId, r.name, realPhone(r.phone), r.email, r.kinds.map((k) => KIND_LABEL[k] ?? k).join(" / "), r.city, r.liveListings, r.leads, r.unlocks, r.calls, r.whatsapp, r.enquiries, r.visits, r.lastLeadAt, r.lastLeadEver, r.joinedAt]
          .map(esc)
          .join(","),
      );
      const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `owner-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toast.error((e as { message?: string })?.message || "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const s = data?.summary;
  const without = s ? s.listers - s.listersWithLeads : 0;
  const maxDay = Math.max(1, ...(s?.daily ?? []).map((d) => d.leads));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Owner Leads</h1>
          <p className="text-sm text-slate-500">
            Are listers getting contacted? View Contact unlocks, call and WhatsApp taps, enquiries and visits for every lister.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting || !data?.rows.length}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} CSV
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <AdminSelect
          aria-label="Period"
          value={days}
          onChange={(v) => setDays(Number(v))}
          className="w-auto min-w-36"
          options={PERIODS.map(([v, l]) => ({ value: v, label: l }))}
        />
        {days === 0 && (
          <>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
            <span className="text-xs text-slate-400">to</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </>
        )}
        <AdminSelect
          aria-label="Listing type"
          value={kind}
          onChange={setKind}
          className="w-auto min-w-36"
          options={[{ value: "", label: "All listing types" }, ...Object.entries(KIND_LABEL).map(([v, l]) => ({ value: v, label: l }))]}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setCity(cityInput.trim());
            setQ(qInput.trim());
          }}
          className="flex flex-wrap gap-2"
        >
          <input value={cityInput} onChange={(e) => setCityInput(e.target.value)} onBlur={() => setCity(cityInput.trim())} placeholder="City" className="h-9 w-32 rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-900" />
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Name, phone, email or ID" className="h-9 w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <button type="submit" className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">Apply</button>
        </form>
      </div>

      {data?.tracking.since && (
        <p className="text-xs text-slate-400">
          View Contact and enquiries are counted from {fmt(data.tracking.since)}. Call and WhatsApp taps are counted only from the day tracking went live, so older periods show none.
        </p>
      )}

      {/* Overall */}
      {s && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button type="button" onClick={() => setShow("all")} className={cn("rounded-xl border p-3 text-left", show === "all" ? "border-slate-900 dark:border-white" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900")}>
              <p className="text-xs text-slate-500">Listers with live listings</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{n(s.listers)}</p>
              <p className="text-[11px] text-slate-400">{n(s.liveListings)} live listings</p>
            </button>
            <button type="button" onClick={() => setShow("with")} className={cn("rounded-xl border p-3 text-left", show === "with" ? "border-emerald-600" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900")}>
              <p className="text-xs text-slate-500">Got at least one lead</p>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {n(s.listersWithLeads)} <span className="text-sm font-semibold text-slate-400">{pct(s.listersWithLeads, s.listers)}</span>
              </p>
              <p className="text-[11px] text-slate-400">of listers with something live</p>
            </button>
            <button type="button" onClick={() => setShow("zero")} className={cn("rounded-xl border p-3 text-left", show === "zero" ? "border-rose-600" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900")}>
              <p className="text-xs text-slate-500">No leads in this period</p>
              <p className="text-2xl font-bold text-rose-700 dark:text-rose-400">
                {n(without)} <span className="text-sm font-semibold text-slate-400">{pct(without, s.listers)}</span>
              </p>
              <p className="text-[11px] text-slate-400">click to see who to follow up</p>
            </button>
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Leads</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{n(s.leads)}</p>
              <p className="text-[11px] text-slate-400">from {n(s.buyers)} signed-in buyers · one buyer per listing counts once</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {Object.entries(TYPE_LABEL).map(([t, l]) => (
              <span key={t} className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {l} · {n(s.byType[t as keyof typeof s.byType] ?? 0)}
              </span>
            ))}
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <th className="px-3 py-2 font-semibold">Listing type</th>
                    <th className="px-3 py-2 text-right font-semibold">Listers</th>
                    <th className="px-3 py-2 text-right font-semibold">With leads</th>
                    <th className="px-3 py-2 text-right font-semibold">Leads</th>
                  </tr>
                </thead>
                <tbody>
                  {s.byKind.map((k) => (
                    <tr key={k.kind} onClick={() => setKind(kind === k.kind ? "" : k.kind)} className={cn("cursor-pointer border-b border-slate-50 last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50", kind === k.kind && "bg-slate-50 dark:bg-slate-800/60")}>
                      <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200">{KIND_LABEL[k.kind] ?? k.kind}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{n(k.listers)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {n(k.listersWithLeads)} <span className="text-xs text-slate-400">{pct(k.listersWithLeads, k.listers)}</span>
                      </td>
                      <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{n(k.leads)}</td>
                    </tr>
                  ))}
                  {!s.byKind.length && (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-xs text-slate-400">Nothing live for these filters.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-500">Leads per day</p>
              {s.daily.length ? (
                <div className="mt-3 flex h-28 items-end gap-0.5">
                  {s.daily.map((d) => (
                    <div
                      key={d.day}
                      title={`${d.day}: ${d.leads} leads to ${d.listers} listers`}
                      className="min-w-[3px] flex-1 rounded-t bg-emerald-500/80 hover:bg-emerald-600"
                      style={{ height: `${Math.max(4, (d.leads / maxDay) * 100)}%` }}
                    />
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-slate-400">No leads in this period.</p>
              )}
              {s.daily.length > 0 && (
                <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                  <span>{s.daily[0].day}</span>
                  <span>peak {maxDay}/day</span>
                  <span>{s.daily[s.daily.length - 1].day}</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Per lister */}
      {loading && !data ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</p>
      ) : !data?.rows.length ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">No listers match these filters.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <th className="px-3 py-2 font-semibold">Lister</th>
                <th className="px-3 py-2 font-semibold">Listings</th>
                <th className="px-3 py-2 text-right font-semibold">Leads</th>
                <th className="px-3 py-2 text-right font-semibold" title="View Contact unlocks">View contact</th>
                <th className="px-3 py-2 text-right font-semibold">Calls</th>
                <th className="px-3 py-2 text-right font-semibold">WhatsApp</th>
                <th className="px-3 py-2 text-right font-semibold" title="Enquiries + visits">Enquiries</th>
                <th className="px-3 py-2 font-semibold">Last lead</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <ListerRow key={r.userId} r={r} open={open === r.userId} onToggle={() => setOpen(open === r.userId ? null : r.userId)} params={params()} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.rows.length > 0 && (
        <div className="flex flex-col items-center gap-2 pb-4 text-xs text-slate-500">
          <span>
            Showing {n(data.rows.length)} of {n(data.matched)}
          </span>
          {data.rows.length < data.matched && (
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200"
            >
              {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />} Load 100 more
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ListerRow({ r, open, onToggle, params }: { r: OwnerLeadRow; open: boolean; onToggle: () => void; params: OwnerLeadsParams }) {
  const phone = realPhone(r.phone);
  const wa = phone?.replace(/\D/g, "").slice(-10);
  const stale = r.liveListings > 0 && r.leads === 0;
  return (
    <>
      <tr className={cn("border-b border-slate-50 align-top dark:border-slate-800", open && "bg-slate-50 dark:bg-slate-800/50")}>
        <td className="px-3 py-2">
          <p className="font-semibold text-slate-900 dark:text-white">
            {r.name || "No name"} <span className="text-xs font-normal text-slate-400">#{r.userId}</span>
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {phone && (
              <>
                <a href={telHref(wa)} className="inline-flex h-6 items-center gap-1 rounded-md bg-emerald-600 px-2 text-[11px] font-bold text-white hover:bg-emerald-700">
                  <Phone className="h-3 w-3" /> {phone}
                </a>
                <a href={`https://wa.me/91${wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-6 items-center gap-1 rounded-md border border-emerald-300 px-2 text-[11px] font-bold text-emerald-700 dark:border-emerald-800">
                  <MessageCircle className="h-3 w-3" />
                </a>
              </>
            )}
            {r.email && (
              <a href={`mailto:${r.email}`} title={r.email} className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <Mail className="h-3 w-3" />
              </a>
            )}
          </div>
        </td>
        <td className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
          <p className="font-semibold">{r.liveListings} live</p>
          <p className="text-slate-400">
            {r.kinds.map((k) => KIND_LABEL[k] ?? k).join(", ") || "—"}
            {r.city ? ` · ${r.city}` : ""}
          </p>
        </td>
        <td className={cn("px-3 py-2 text-right text-base font-bold tabular-nums", stale ? "text-rose-600" : "text-slate-900 dark:text-white")}>{r.leads}</td>
        <td className="px-3 py-2 text-right tabular-nums">{r.unlocks}</td>
        <td className="px-3 py-2 text-right tabular-nums">{r.calls}</td>
        <td className="px-3 py-2 text-right tabular-nums">{r.whatsapp}</td>
        <td className="px-3 py-2 text-right tabular-nums">{r.enquiries + r.visits}</td>
        <td className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
          {fmt(r.lastLeadAt)}
          {!r.lastLeadAt && r.lastLeadEver && <p className="text-slate-400">ever: {fmt(r.lastLeadEver)}</p>}
          {!r.lastLeadEver && <p className="text-rose-500">never</p>}
        </td>
        <td className="px-3 py-2 text-right">
          <button type="button" onClick={onToggle} className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200">
            Details {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </td>
      </tr>
      {open && (
        <tr className="border-b border-slate-100 dark:border-slate-800">
          <td colSpan={9} className="bg-slate-50 px-3 pb-4 dark:bg-slate-800/40">
            <ListerDetail userId={r.userId} params={params} onClose={onToggle} />
          </td>
        </tr>
      )}
    </>
  );
}

function ListerDetail({ userId, params, onClose }: { userId: number; params: OwnerLeadsParams; onClose: () => void }) {
  const [d, setD] = useState<OwnerLeadsDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { days, from, to } = params;
  useEffect(() => {
    let live = true;
    adminApi
      .ownerLeadsDetail(userId, { days, from, to })
      .then((x) => live && setD(x))
      .catch((e) => live && setErr((e as { message?: string })?.message || "Couldn't load details"));
    return () => {
      live = false;
    };
  }, [userId, days, from, to]);

  if (err) return <p className="py-3 text-sm text-rose-600">{err}</p>;
  if (!d) return <Loader2 className="my-4 h-5 w-5 animate-spin text-slate-400" />;

  return (
    <div className="grid gap-4 pt-3 lg:grid-cols-2">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Live listings ({d.listings.length})</p>
          <span className="text-xs text-slate-400">{d.owner.credits} credits</span>
        </div>
        <ul className="max-h-80 space-y-1 overflow-y-auto text-xs">
          {d.listings.map((l) => {
            const href = listingHref(l.kind, l.listingId);
            return (
              <li key={`${l.kind}-${l.listingId}`} className="flex items-center gap-2 rounded-md bg-white px-2 py-1.5 dark:bg-slate-900">
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{KIND_LABEL[l.kind] ?? l.kind}</span>
                {href ? (
                  <Link href={href} target="_blank" className="min-w-0 flex-1 truncate text-slate-800 hover:underline dark:text-slate-200">
                    {l.title || `#${l.listingId}`}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-200">{l.title || `#${l.listingId}`}</span>
                )}
                <span className={cn("shrink-0 font-bold tabular-nums", l.leads ? "text-emerald-700 dark:text-emerald-400" : "text-rose-500")}>{l.leads}</span>
              </li>
            );
          })}
          {!d.listings.length && <li className="text-slate-400">Nothing live right now.</li>}
        </ul>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Contacts in this period ({d.events.length})</p>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="max-h-80 space-y-1 overflow-y-auto text-xs">
          {d.events.map((e) => (
            <li key={e.id} className="rounded-md bg-white px-2 py-1.5 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{TYPE_LABEL[e.type] ?? e.type}</span>
                <span className="shrink-0 text-slate-400">
                  {fmtTime(e.createdAt)}
                  {e.platform && e.platform !== "backfill" ? ` · ${e.platform}` : ""}
                </span>
              </div>
              <p className="truncate text-slate-500">
                {e.buyerName || (e.actorUserId ? `User #${e.actorUserId}` : "Guest")}
                {realPhone(e.buyerPhone) ? ` · ${e.buyerPhone}` : ""} → {e.listingTitle || `${KIND_LABEL[e.listingKind] ?? e.listingKind} #${e.listingId}`}
              </p>
            </li>
          ))}
          {!d.events.length && <li className="text-slate-400">No contacts in this period.</li>}
        </ul>
      </div>
    </div>
  );
}
