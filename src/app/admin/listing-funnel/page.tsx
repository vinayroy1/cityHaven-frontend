"use client";

/**
 * Listing funnel: where people give up while posting a listing, for every listing form.
 * Pick a form chip to see its step-by-step funnel; "All forms" compares forms (click a row to drill in).
 * Filters live in the URL (?form=&days=&device=&source=) so a view can be shared.
 * Data: /admin/listing-funnel (events from lib/listingFunnel). Session = one attempt at a form.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Compass,
  Globe,
  Hammer,
  Hotel,
  Layers,
  Loader2,
  LogIn,
  Monitor,
  PenTool,
  Phone,
  RefreshCw,
  Smartphone,
  Sofa,
  Sparkles,
  Tablet,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { adminApi, type ListingFunnelParams, type ListingFunnelResponse } from "@/features/admin/api";
import { DISPLAY_LOCALE } from "@/lib/locale";

const FORMS: { key: string; label: string; icon: LucideIcon }[] = [
  { key: "", label: "All forms", icon: Layers },
  { key: "property", label: "Property", icon: Building2 },
  { key: "flatmate", label: "Flatmate", icon: Users },
  { key: "project", label: "New project", icon: Building2 },
  { key: "stay", label: "Hotel / stay", icon: Hotel },
  { key: "interior", label: "Interior", icon: Sofa },
  { key: "construction", label: "Construction", icon: Hammer },
  { key: "architect", label: "Architect", icon: PenTool },
  { key: "pandit", label: "Pandit / vastu", icon: Compass },
  { key: "advisor", label: "Advisor", icon: UserRound },
];
const FORM_LABEL = Object.fromEntries(FORMS.map((f) => [f.key, f.label])) as Record<string, string>;
const PERIODS: { key: number; label: string }[] = [
  { key: 1, label: "24h" },
  { key: 7, label: "7 days" },
  { key: 30, label: "30 days" },
  { key: 90, label: "90 days" },
];
const DEVICES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: "", label: "All", icon: Globe },
  { key: "mobile", label: "Mobile", icon: Smartphone },
  { key: "tablet", label: "Tablet", icon: Tablet },
  { key: "desktop", label: "Desktop", icon: Monitor },
];
const DEFAULTS: ListingFunnelParams = { days: 7, form: "", device: "", source: "" };

const n = (v: number) => v.toLocaleString(DISPLAY_LOCALE);
const rate = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const pct = (a: number, b: number) => (b ? `${rate(a, b)}%` : "—");
const secs = (s: number | null) => (s == null ? "—" : s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`);
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const formName = (k: string) => FORM_LABEL[k] ?? cap(k);

/** Colour by how bad a drop between steps is (share of people lost at that step). */
const dropTone = (lostShare: number) =>
  lostShare >= 0.3
    ? "text-rose-700 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-300"
    : lostShare >= 0.15
      ? "text-amber-700 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300"
      : "text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300";
const rateTone = (r: number) => (r >= 50 ? "text-emerald-600 dark:text-emerald-400" : r >= 20 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400");

function readUrlParams(): ListingFunnelParams {
  const q = new URLSearchParams(window.location.search);
  const days = Number(q.get("days"));
  return { days: PERIODS.some((p) => p.key === days) ? days : 7, form: q.get("form") ?? "", device: q.get("device") ?? "", source: q.get("source") ?? "" };
}

function Card({ title, hint, icon: Icon, children, action }: { title: string; hint?: string; icon?: LucideIcon; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
            {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700">{children}</p>;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
        active
          ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { key: T; label: string; icon?: LucideIcon }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
      {options.map((o) => {
        const Icon = o.icon;
        const active = o.key === value;
        return (
          <button
            key={String(o.key)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.key)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
              active ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Stat({ label, value, sub, icon: Icon, tone }: { label: string; value: string; sub?: React.ReactNode; icon: LucideIcon; tone: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-black tabular-nums text-slate-900 dark:text-white">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

function Bar({ value, max, tone = "bg-indigo-500" }: { value: number; max: number; tone?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div className={`h-full rounded-full transition-all duration-500 ${tone}`} style={{ width: `${max ? Math.max((value / max) * 100, value ? 2 : 0) : 0}%` }} />
    </div>
  );
}

/** Started vs published per bucket; rows are clickable when onPick is given. */
function BucketList({
  rows,
  label,
  icon,
  onPick,
  active,
}: {
  rows: ListingFunnelResponse["byForm"];
  label: (k: string) => string;
  icon?: (k: string) => LucideIcon | undefined;
  onPick?: (k: string) => void;
  active?: string;
}) {
  if (!rows.length) return <Empty>No data in this period.</Empty>;
  const max = Math.max(...rows.map((r) => r.sessions), 1);
  return (
    <ul className="-mx-2.5 space-y-0.5">
      {rows.map((r) => {
        const Icon = icon?.(r.key);
        const rr = rate(r.published, r.sessions);
        const inner = (
          <>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                {Icon && <Icon className="h-4 w-4 shrink-0 text-slate-400" />}
                <span className="truncate">{label(r.key)}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-slate-500">
                <b className="text-slate-800 dark:text-slate-100">{n(r.published)}</b> / {n(r.sessions)} · <b className={rateTone(rr)}>{r.sessions ? `${rr}%` : "—"}</b>
              </span>
            </div>
            <div className="relative mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="absolute inset-y-0 left-0 rounded-full bg-slate-300 dark:bg-slate-600" style={{ width: `${(r.sessions / max) * 100}%` }} />
              <div className="absolute inset-y-0 left-0 rounded-full bg-emerald-500" style={{ width: `${(r.published / max) * 100}%` }} />
            </div>
          </>
        );
        return (
          <li key={r.key}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(r.key)}
                className={`w-full rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 ${active === r.key ? "bg-indigo-50 ring-1 ring-indigo-200 dark:bg-indigo-950/40 dark:ring-indigo-800" : ""}`}
              >
                {inner}
              </button>
            ) : (
              <div className="px-2.5 py-2">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Legend() {
  return (
    <span className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
      <span className="flex items-center gap-1">
        <i className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" /> Started
      </span>
      <span className="flex items-center gap-1">
        <i className="h-2 w-2 rounded-full bg-emerald-500" /> Published
      </span>
    </span>
  );
}

function DailyChart({ days }: { days: ListingFunnelResponse["daily"] }) {
  if (!days.length) return <Empty>No data in this period.</Empty>;
  const max = Math.max(...days.map((d) => d.sessions), 1);
  return (
    <div className="flex h-44 items-end gap-1 pb-6 pt-8">
      {days.map((d) => (
        <div key={d.day} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
          <div className="pointer-events-none absolute top-0 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[11px] text-white group-hover:block dark:bg-white dark:text-slate-900">
            {d.day}: {n(d.sessions)} started · {n(d.published)} published
          </div>
          <div className="relative w-full max-w-8 overflow-hidden rounded-t-md bg-slate-200 group-hover:bg-slate-300 dark:bg-slate-700" style={{ height: `${(d.sessions / max) * 100}%`, minHeight: d.sessions ? 3 : 0 }}>
            <div className="absolute inset-x-0 bottom-0 bg-emerald-500" style={{ height: `${d.sessions ? (d.published / d.sessions) * 100 : 0}%` }} />
          </div>
          {(days.length <= 31 || days.indexOf(d) % 7 === 0) && <span className="absolute -bottom-5 text-[10px] text-slate-400">{d.day.slice(8, 10)}</span>}
        </div>
      ))}
    </div>
  );
}

const SCREEN: Record<string, string> = { signup: "Signup screen", login: "Login screen", verify: "Email code screen" };
const LAST_ACTION: Record<string, string> = {
  shown: "looked, did nothing",
  typing: "was filling it in",
  submit: "pressed the button, no answer came back",
  error: "saw an error and stopped",
  closed: "closed the popup",
  left_page: "left the website",
  skipped: "skipped the code",
  forgot_password: "went to reset the password",
  opened_terms: "opened the Terms page",
  account_exists: "was told the account already exists",
  account_created: "account created",
  logged_in: "logged in",
  code_sent: "asked for a code",
  verified: "verified, but didn't post",
};

function Rows({ rows, max, tone }: { rows: { label: string; value: number; note?: string }[]; max: number; tone?: string }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="min-w-0 text-slate-700 dark:text-slate-200">{r.label}</span>
            <span className="shrink-0 text-xs tabular-nums text-slate-500">
              <b className="text-sm text-slate-900 dark:text-white">{n(r.value)}</b> {r.note}
            </span>
          </div>
          <Bar value={r.value} max={max} tone={tone} />
        </li>
      ))}
    </ul>
  );
}

/** Inside the signup popup of the listing forms: how far people get, which box stops them, what they saw. */
function SignupPopupCard({ s }: { s: NonNullable<ListingFunnelResponse["signup"]> }) {
  const sub = "mb-3 text-xs font-bold text-slate-500";
  return (
    <Card title="Inside the signup popup" hint="Logged-out people who reached the popup. We never record what they typed." icon={LogIn}>
      {!s.shown ? (
        <Empty>Nobody reached the signup popup in this period, or it was before this tracking started.</Empty>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className={sub}>How far they got</h3>
            <Rows
              max={s.shown}
              rows={[
                { label: "Saw the popup", value: s.shown },
                { label: "Started typing", value: s.typed },
                { label: "Pressed the button", value: s.pressed },
                { label: "Got an account or logged in", value: s.account },
                { label: "Saw the email code screen", value: s.code },
                { label: "Entered the right code", value: s.verified },
              ].map((r) => ({ ...r, note: `· ${pct(r.value, s.shown)}` }))}
            />
          </div>
          <div>
            <h3 className={sub}>Boxes filled on the signup screen</h3>
            {s.signup ? (
              <Rows
                max={s.signup}
                tone="bg-emerald-500"
                rows={[
                  { label: "Full name", value: s.name },
                  { label: "WhatsApp number", value: s.mobile },
                  { label: "Email", value: s.email },
                  { label: "Password", value: s.password },
                ].map((r) => ({ ...r, note: `· ${pct(r.value, s.signup)}` }))}
              />
            ) : (
              <Empty>Nobody saw the signup screen.</Empty>
            )}
          </div>
          <div>
            <h3 className={sub}>Last thing done by people who didn&apos;t post</h3>
            {s.stops.length ? (
              <Rows
                max={s.stops[0].sessions}
                tone="bg-rose-400"
                rows={s.stops.map((r) => ({
                  label: `${SCREEN[r.screen] ?? r.screen}: ${LAST_ACTION[r.action] ?? r.action}`,
                  value: r.sessions,
                  note: r.medianSeconds == null ? undefined : `· after ${secs(r.medianSeconds)}`,
                }))}
              />
            ) : (
              <Empty>Everyone who saw the popup posted.</Empty>
            )}
          </div>
          <div>
            <h3 className={sub}>Errors they saw</h3>
            {s.errors.length ? (
              <Rows
                max={s.errors[0].sessions}
                tone="bg-amber-400"
                rows={s.errors.map((r) => ({ label: `${SCREEN[r.screen] ?? r.screen}: ${r.message}`, value: r.sessions, note: `people · ${n(r.times)}× total` }))}
              />
            ) : (
              <Empty>No errors recorded.</Empty>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-100 dark:bg-slate-800" />
        ))}
      </div>
      <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-56 rounded-2xl bg-slate-100 dark:bg-slate-800" />
        <div className="h-56 rounded-2xl bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
}

export default function ListingFunnelPage() {
  const [params, setParams] = useState<ListingFunnelParams | null>(null);
  const [data, setData] = useState<ListingFunnelResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Partial<ListingFunnelParams>) => setParams((p) => ({ ...(p ?? DEFAULTS), ...patch }));

  // Filters come from the URL after mount (avoids a server/client mismatch).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL
    setParams(readUrlParams());
  }, []);

  const load = useCallback(async () => {
    if (!params) return;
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
    if (!params) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on filter change
    void load();
    const q = new URLSearchParams(Object.entries(params).filter(([k, v]) => v !== undefined && v !== "" && !(k === "days" && v === 7)).map(([k, v]) => [k, String(v)]));
    const qs = q.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [load, params]);

  const p = params ?? DEFAULTS;
  const t = data?.totals;
  const funnel = useMemo(() => data?.funnel ?? [], [data]);
  const funnelMax = funnel[0]?.sessions ?? 0;

  /** The step that loses the most people: the first thing to fix. */
  const worst = useMemo(() => {
    let best: { from: string; to: string; lost: number; share: number } | null = null;
    for (let i = 1; i < funnel.length; i++) {
      const lost = funnel[i - 1].sessions - funnel[i].sessions;
      if (lost > 0 && (!best || lost > best.lost)) best = { from: funnel[i - 1].step, to: funnel[i].step, lost, share: lost / (funnel[i - 1].sessions || 1) };
    }
    return best;
  }, [funnel]);
  const topLeft = data?.leftAt[0];
  const topBlocker = data?.blockers[0];
  const filtersOn = !!(p.form || p.device || p.source || p.days !== 7);
  const timingMax = Math.max(...(data?.timing ?? []).map((x) => x.medianSeconds ?? 0), 1);

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">Listing funnel</h1>
          <p className="mt-0.5 text-sm text-slate-500">See where people give up while posting a listing, and why.</p>
        </div>
        <div className="flex items-center gap-2">
          {filtersOn && (
            <button
              type="button"
              onClick={() => setParams(DEFAULTS)}
              className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" /> Reset filters
            </button>
          )}
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="sticky top-0 z-20 -mx-4 space-y-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 dark:border-slate-800 dark:bg-slate-950/90">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {FORMS.map((f) => (
            <Chip key={f.key} active={(p.form ?? "") === f.key} onClick={() => set({ form: f.key })}>
              <f.icon className="h-4 w-4" />
              {f.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="h-4 w-4 text-slate-400" />
          <Segmented label="Period" value={p.days ?? 7} onChange={(v) => set({ days: v })} options={PERIODS} />
          <Segmented label="Device" value={p.device ?? ""} onChange={(v) => set({ device: v })} options={DEVICES} />
          {p.source && (
            <span className="inline-flex h-8 items-center gap-1 rounded-full bg-indigo-50 pr-1 pl-3 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
              Source: {p.source}
              <button type="button" aria-label="Clear source" onClick={() => set({ source: "" })} className="rounded-full p-1 hover:bg-indigo-100 dark:hover:bg-indigo-900">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>
      </div>

      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}

      {!data && !error && <Skeleton />}

      {data && t && (
        <div className={`space-y-5 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Form attempts" value={n(t.sessions)} icon={Layers} tone="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300" sub={t.automated ? `People who opened a form. ${n(t.automated)} bot visits not counted` : "People who opened a form"} />
            <Stat
              label="Published"
              value={n(t.published)}
              icon={CheckCircle2}
              tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300"
              sub={
                <>
                  <b className={rateTone(rate(t.published, t.sessions))}>{pct(t.published, t.sessions)}</b> completion rate
                </>
              }
            />
            <Stat label="Gave up" value={n(Math.max(t.sessions - t.published, 0))} icon={ArrowDownRight} tone="bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300" sub={`${pct(Math.max(t.sessions - t.published, 0), t.sessions)} of attempts`} />
            <Stat label="Hit the login wall" value={n(t.loginWall)} icon={LogIn} tone="bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300" sub={`${pct(t.loginWall, t.sessions)} of attempts`} />
          </div>

          {/* Insights */}
          {t.sessions > 0 && (worst || topLeft || topBlocker) && (
            <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-4 dark:border-indigo-900/50 dark:from-indigo-950/40 dark:to-slate-900">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-indigo-700 uppercase dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" /> What to fix first
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-200">
                {worst && (
                  <li>
                    Biggest drop: <b>{n(worst.lost)}</b> people ({Math.round(worst.share * 100)}%) left between <b>{worst.from}</b> and <b>{worst.to}</b>.
                  </li>
                )}
                {!worst && topLeft && (
                  <li>
                    Most people who gave up stopped at <b>{topLeft.step ?? "the first screen"}</b>
                    {!p.form && ` (${formName(topLeft.form)})`}: {n(topLeft.sessions)} people.
                  </li>
                )}
                {topBlocker && (
                  <li>
                    Most common error: <b>“{topBlocker.reason}”</b>, seen by {n(topBlocker.sessions)} people
                    {topBlocker.step ? ` on ${topBlocker.step}` : ""}
                    {!p.form ? ` (${formName(topBlocker.form)})` : ""}.
                  </li>
                )}
              </ul>
            </div>
          )}

          {t.sessions === 0 && <Empty>No one opened {p.form ? `the ${formName(p.form)} form` : "a listing form"} in this period. Try a longer period or another form.</Empty>}

          {/* Funnel or form comparison */}
          {t.sessions > 0 &&
            (p.form ? (
              <Card title={`${formName(p.form)}: how far people get`} hint="Each bar = people who reached that step. Red and amber badges mark the biggest drops." icon={ArrowDownRight}>
                {funnel.length ? (
                  <ol className="space-y-1">
                    {funnel.map((f, i) => {
                      const prev = i ? funnel[i - 1].sessions : f.sessions;
                      const lost = prev - f.sessions;
                      const share = prev ? lost / prev : 0;
                      return (
                        <li key={f.stepIndex} className="grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 py-1.5 sm:grid-cols-[28px_200px_minmax(0,1fr)_150px]">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{f.stepIndex + 1}</span>
                          <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">{f.step}</span>
                          <div className="col-span-2 sm:col-span-1">
                            <Bar value={f.sessions} max={funnelMax} />
                          </div>
                          <span className="col-span-2 flex items-center justify-end gap-2 text-xs tabular-nums sm:col-span-1">
                            <span className="text-slate-700 dark:text-slate-200">
                              <b>{n(f.sessions)}</b> <span className="text-slate-400">· {f.pct}%</span>
                            </span>
                            {i > 0 && lost > 0 && <span className={`rounded-md px-1.5 py-0.5 font-bold ${dropTone(share)}`}>−{n(lost)}</span>}
                          </span>
                        </li>
                      );
                    })}
                    <li className="mt-2 grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 rounded-xl bg-emerald-50 py-2 sm:grid-cols-[28px_200px_minmax(0,1fr)_150px] dark:bg-emerald-950/30">
                      <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-600" />
                      <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Published</span>
                      <div className="col-span-2 sm:col-span-1">
                        <Bar value={t.published} max={funnelMax} tone="bg-emerald-500" />
                      </div>
                      <span className="col-span-2 pr-2 text-right text-xs tabular-nums text-slate-700 sm:col-span-1 dark:text-slate-200">
                        <b>{n(t.published)}</b> <span className="text-slate-400">· {pct(t.published, t.sessions)}</span>
                      </span>
                    </li>
                  </ol>
                ) : (
                  <Empty>No step data for this form in this period. Single-page forms show totals only.</Empty>
                )}
              </Card>
            ) : (
              <Card title="Forms compared" hint="Click a form to see its step-by-step funnel." icon={Layers} action={<Legend />}>
                <BucketList rows={data.byForm} label={formName} icon={(k) => FORMS.find((f) => f.key === k)?.icon} onPick={(k) => set({ form: k })} />
              </Card>
            ))}

          {t.sessions > 0 && (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <Card title="Where people stopped" hint="Last step seen by people who never published." icon={ArrowDownRight}>
                  {data.leftAt.length ? (
                    <ul className="space-y-3">
                      {data.leftAt.map((r, i) => (
                        <li key={i}>
                          <div className="mb-1 flex justify-between gap-3 text-sm">
                            <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                              {!p.form && <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800">{formName(r.form)}</span>}
                              {r.step ?? "First screen"}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums">{n(r.sessions)}</span>
                          </div>
                          <Bar value={r.sessions} max={data.leftAt[0].sessions} tone="bg-rose-400" />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Empty>Nobody gave up in this period.</Empty>
                  )}
                </Card>
                <Card title="Top blockers" hint="Error messages people saw, by how many people saw them." icon={AlertTriangle}>
                  {data.blockers.length ? (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.blockers.map((b, i) => (
                        <li key={i} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
                          <span className="flex min-w-0 gap-2.5">
                            <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${b.event === "step_error" ? "text-amber-500" : "text-rose-500"}`} />
                            <span className="min-w-0">
                              <span className="block text-sm text-slate-800 dark:text-slate-100">{b.reason}</span>
                              <span className="mt-1 flex flex-wrap gap-1 text-[11px] font-semibold text-slate-500">
                                {!p.form && <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{formName(b.form)}</span>}
                                {b.step && <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{b.step}</span>}
                                {b.event !== "step_error" && <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-600 dark:bg-rose-950/50">{b.event.replace(/_/g, " ")}</span>}
                              </span>
                            </span>
                          </span>
                          <span className="shrink-0 text-right text-xs tabular-nums text-slate-500">
                            <b className="text-sm text-slate-900 dark:text-white">{n(b.sessions)}</b> people
                            <br />
                            {n(b.times)}× total
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Empty>No errors recorded.</Empty>
                  )}
                </Card>
              </div>

              {data.signup && <SignupPopupCard s={data.signup} />}

              <Card title="Left their contact, didn't publish" hint="Mobile and email typed on step 1 by people who stopped. Worth a call or WhatsApp." icon={Phone}>
            {data.contacts?.length ? (
              <div className="-mx-4 overflow-x-auto sm:-mx-5">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs text-slate-500 dark:border-slate-800">
                      <th className="px-4 pb-2 font-semibold sm:px-5">Contact</th>
                      <th className="pb-2 font-semibold">Form</th>
                      <th className="pb-2 font-semibold">Stopped at</th>
                      <th className="pb-2 font-semibold">From</th>
                      <th className="px-4 pb-2 text-right font-semibold sm:px-5">When</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.contacts.map((c) => (
                      <tr key={c.sessionId}>
                        <td className="px-4 py-2.5 sm:px-5">
                          {c.name && <span className="block text-xs font-semibold text-slate-500">{c.name}</span>}
                          {c.mobile && (
                            <a href={`tel:${c.mobile}`} className="block font-semibold text-slate-900 hover:text-rose-600 dark:text-white">
                              {c.mobile}
                            </a>
                          )}
                          {c.email && (
                            <a href={`mailto:${c.email}`} className="block text-xs text-slate-500 hover:text-rose-600">
                              {c.email}
                            </a>
                          )}
                        </td>
                        <td className="py-2.5">{formName(c.form)}</td>
                        <td className="py-2.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{c.lastStep ?? "—"}</span>
                          {c.path && <span className="mt-0.5 block max-w-[220px] truncate text-[11px] text-slate-400">{c.path}</span>}
                        </td>
                        <td className="py-2.5 text-xs text-slate-500">
                          {c.source || "direct"}
                          {c.device ? ` · ${c.device}` : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs tabular-nums text-slate-500 sm:px-5">
                          {new Date(c.lastAt ?? c.givenAt).toLocaleString(DISPLAY_LOCALE, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>Nobody left a contact without publishing in this period.</Empty>
            )}
          </Card>

          <Card title="Per day" hint="Hover a bar to see the numbers." icon={CalendarDays} action={<Legend />}>
                <DailyChart days={data.daily} />
              </Card>

              <div className="grid gap-5 lg:grid-cols-3">
                <Card title="Time per step" hint="Median time to finish each step. Amber = over 2 minutes." icon={Clock}>
                  {data.timing.length ? (
                    <ul className="space-y-3">
                      {data.timing.map((r, i) => {
                        const slow = (r.medianSeconds ?? 0) >= 120;
                        return (
                          <li key={i}>
                            <div className="mb-1 flex justify-between gap-3 text-sm">
                              <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                                {!p.form && <span className="mr-1 text-[11px] font-semibold text-slate-400">{formName(r.form)} ·</span>}
                                {r.step ?? "—"}
                              </span>
                              <span className={`shrink-0 font-semibold tabular-nums ${slow ? "text-amber-600" : ""}`}>{secs(r.medianSeconds)}</span>
                            </div>
                            <Bar value={r.medianSeconds ?? 0} max={timingMax} tone={slow ? "bg-amber-400" : "bg-sky-400"} />
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <Empty>No completed steps yet.</Empty>
                  )}
                </Card>
                <Card title="By device" hint="Click one to filter the page." icon={Smartphone}>
                  <BucketList rows={data.byDevice} label={cap} icon={(k) => DEVICES.find((d) => d.key === k)?.icon} onPick={(k) => set({ device: p.device === k ? "" : k })} active={p.device} />
                </Card>
                <Card title="By source" hint="Where people came from. Click one to filter." icon={Globe}>
                  <BucketList rows={data.bySource} label={(k) => k || "direct"} onPick={(k) => set({ source: p.source === k ? "" : k })} active={p.source} />
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
