"use client";

/**
 * Listing funnel: where people give up while posting a listing, for every listing form.
 * Pick a form to see its step-by-step funnel; "All forms" compares forms. Data: /admin/listing-funnel
 * (events from lib/listingFunnel). Sessions = one attempt at a form; published = it ended in a listing.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { AdminSelect } from "@/features/admin/ui";
import { adminApi, type ListingFunnelParams, type ListingFunnelResponse } from "@/features/admin/api";

const FORMS: [string, string][] = [
  ["", "All forms"],
  ["property", "Property"],
  ["flatmate", "Flatmate"],
  ["project", "New project"],
  ["stay", "Hotel / stay"],
  ["interior", "Interior designer"],
  ["construction", "Construction"],
  ["architect", "Architect"],
  ["pandit", "Pandit / vastu"],
  ["advisor", "Property advisor"],
];
const FORM_LABEL = Object.fromEntries(FORMS) as Record<string, string>;
const PERIODS: [number, string][] = [
  [1, "Last 24 hours"],
  [7, "Last 7 days"],
  [30, "Last 30 days"],
  [90, "Last 90 days"],
];
const DEVICES: [string, string][] = [
  ["", "All devices"],
  ["mobile", "Mobile"],
  ["tablet", "Tablet"],
  ["desktop", "Desktop"],
];

const n = (v: number) => v.toLocaleString("en-IN");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "—");
const secs = (s: number | null) => (s == null ? "—" : s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`);

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 ${className}`}>
      <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

function Bar({ value, max, tone = "bg-rose-500" }: { value: number; max: number; tone?: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${max ? Math.max((value / max) * 100, value ? 2 : 0) : 0}%` }} />
    </div>
  );
}

function BucketTable({ rows, label }: { rows: ListingFunnelResponse["byForm"]; label: (k: string) => string }) {
  if (!rows.length) return <p className="text-sm text-slate-500">No data yet.</p>;
  const max = Math.max(...rows.map((r) => r.sessions));
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-slate-500">
          <th className="pb-2 font-semibold">Name</th>
          <th className="pb-2 font-semibold">Started</th>
          <th className="pb-2 font-semibold">Published</th>
          <th className="pb-2 font-semibold">Rate</th>
          <th className="w-1/3 pb-2" />
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((r) => (
          <tr key={r.key}>
            <td className="py-2 font-semibold text-slate-800 dark:text-slate-200">{label(r.key)}</td>
            <td className="py-2 tabular-nums">{n(r.sessions)}</td>
            <td className="py-2 tabular-nums">{n(r.published)}</td>
            <td className="py-2 tabular-nums">{pct(r.published, r.sessions)}</td>
            <td className="py-2">
              <Bar value={r.sessions} max={max} tone="bg-slate-400" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function ListingFunnelPage() {
  const [params, setParams] = useState<ListingFunnelParams>({ days: 7, form: "property", device: "" });
  const [data, setData] = useState<ListingFunnelResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.listingFunnel(params));
    } catch (e) {
      setError((e as Error)?.message || "Could not load the funnel");
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on filter change
    void load();
  }, [load]);

  const t = data?.totals;
  const funnelMax = data?.funnel[0]?.sessions ?? 0;

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Listing funnel</h1>
          <p className="text-sm text-slate-500">Where people give up while posting a listing. One session = one attempt at a form.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdminSelect aria-label="Form" value={params.form ?? ""} onChange={(v) => setParams((p) => ({ ...p, form: v }))} options={FORMS.map(([value, label]) => ({ value, label }))} />
          <AdminSelect aria-label="Period" value={params.days ?? 7} onChange={(v) => setParams((p) => ({ ...p, days: Number(v) }))} options={PERIODS.map(([value, label]) => ({ value, label }))} />
          <AdminSelect aria-label="Device" value={params.device ?? ""} onChange={(v) => setParams((p) => ({ ...p, device: v }))} options={DEVICES.map(([value, label]) => ({ value, label }))} />
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}

      {data && t && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Form attempts" value={n(t.sessions)} />
            <Stat label="Published" value={n(t.published)} sub={`${pct(t.published, t.sessions)} completion`} />
            <Stat label="Dropped" value={n(t.sessions - t.published)} />
            <Stat label="Asked to log in" value={n(t.loginWall)} sub={`${pct(t.loginWall, t.sessions)} of attempts`} />
          </div>

          {params.form ? (
            <Card title={`${FORM_LABEL[params.form] ?? params.form}: how far people get`}>
              {data.funnel.length ? (
                <div className="space-y-2.5">
                  {data.funnel.map((f, i) => {
                    const prev = i ? data.funnel[i - 1].sessions : f.sessions;
                    const drop = prev - f.sessions;
                    return (
                      <div key={f.stepIndex} className="grid grid-cols-[minmax(120px,200px)_1fr_auto] items-center gap-3">
                        <span className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">
                          {f.stepIndex + 1}. {f.step}
                        </span>
                        <Bar value={f.sessions} max={funnelMax} />
                        <span className="w-36 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">
                          {n(f.sessions)} · {f.pct}%{drop > 0 && i > 0 ? <span className="ml-1 font-semibold text-rose-600">−{n(drop)}</span> : null}
                        </span>
                      </div>
                    );
                  })}
                  <div className="grid grid-cols-[minmax(120px,200px)_1fr_auto] items-center gap-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Published</span>
                    <Bar value={t.published} max={funnelMax} tone="bg-emerald-500" />
                    <span className="w-36 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {n(t.published)} · {pct(t.published, t.sessions)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">No step data for this form in this period (single-page forms show totals only).</p>
              )}
            </Card>
          ) : (
            <Card title="By form">
              <BucketTable rows={data.byForm} label={(k) => FORM_LABEL[k] ?? k} />
            </Card>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Where people stopped (not published)">
              {data.leftAt.length ? (
                <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {data.leftAt.map((r, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span className="text-slate-700 dark:text-slate-200">
                        {!params.form && <span className="mr-1 text-xs font-semibold text-slate-400">{FORM_LABEL[r.form] ?? r.form} ·</span>}
                        {r.step ?? "—"}
                      </span>
                      <span className="tabular-nums font-semibold">{n(r.sessions)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Nobody dropped off in this period.</p>
              )}
            </Card>
            <Card title="Top blockers (errors people saw)">
              {data.blockers.length ? (
                <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {data.blockers.map((b, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-slate-800 dark:text-slate-100">{b.reason}</span>
                        <span className="text-xs text-slate-400">
                          {!params.form && `${FORM_LABEL[b.form] ?? b.form} · `}
                          {b.step ?? "—"}
                          {b.event !== "step_error" && ` · ${b.event.replace("_", " ")}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {n(b.sessions)} people
                        <br />
                        {n(b.times)}×
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No errors recorded.</p>
              )}
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card title="Time per step (median)">
              {data.timing.length ? (
                <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {data.timing.map((r, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span className="truncate text-slate-700 dark:text-slate-200">
                        {!params.form && <span className="mr-1 text-xs text-slate-400">{FORM_LABEL[r.form] ?? r.form} ·</span>}
                        {r.step ?? "—"}
                      </span>
                      <span className="tabular-nums">{secs(r.medianSeconds)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No completed steps yet.</p>
              )}
            </Card>
            <Card title="By device">
              <BucketTable rows={data.byDevice} label={(k) => k[0].toUpperCase() + k.slice(1)} />
            </Card>
            <Card title="By source">
              <BucketTable rows={data.bySource} label={(k) => k} />
            </Card>
          </div>

          <Card title="Per day">
            {data.daily.length ? (
              <BucketTable rows={data.daily.map((d) => ({ key: d.day, sessions: d.sessions, published: d.published }))} label={(k) => k} />
            ) : (
              <p className="text-sm text-slate-500">No data yet.</p>
            )}
          </Card>
        </>
      )}
      {!data && loading && <Loader2 className="h-6 w-6 animate-spin text-slate-400" />}
    </div>
  );
}
