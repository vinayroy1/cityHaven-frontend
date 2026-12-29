"use client";

// Payment gateways: switch each on or off, choose live or test, the order they are tried in
// (lower number first, the next one takes over) and amount limits. Keys stay in the server env:
// this panel only shows whether they are set.
import React from "react";
import { CheckCircle2, CircleAlert, KeyRound, Landmark, Loader2, Save } from "lucide-react";
import { inputBase } from "@/components/propertyListing/theme";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils/cn";
import { formatDateSafe, useIsMounted } from "@/features/admin/dateUtils";
import {
  type AdminPaymentGateway,
  type AdminPaymentGatewayUpdate,
  useAdminGetPaymentGatewaysQuery,
  useAdminUpdatePaymentGatewayMutation,
} from "@/features/contactVerify/api";

type Draft = Required<Pick<AdminPaymentGateway, "isEnabled" | "mode" | "priority">> & { minAmount: number | null; maxAmount: number | null };

const draftOf = (g: AdminPaymentGateway): Draft => ({ isEnabled: g.isEnabled, mode: g.mode, priority: g.priority, minAmount: g.minAmount, maxAmount: g.maxAmount });

const diff = (g: AdminPaymentGateway, d: Draft): AdminPaymentGatewayUpdate => {
  const out: AdminPaymentGatewayUpdate = {};
  (Object.keys(d) as (keyof Draft)[]).forEach((k) => {
    if (d[k] !== g[k]) (out as Record<string, unknown>)[k] = d[k];
  });
  return out;
};

export function PaymentGatewaysAdmin() {
  const mounted = useIsMounted();
  const { data: gateways = [], isLoading } = useAdminGetPaymentGatewaysQuery();
  const [update, { isLoading: saving }] = useAdminUpdatePaymentGatewayMutation();
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>({});
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);

  const draft = (g: AdminPaymentGateway) => drafts[g.id] ?? draftOf(g);
  const setDraft = (g: AdminPaymentGateway, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [g.id]: { ...draft(g), ...patch } }));
  const changes = gateways.map((g) => ({ g, data: diff(g, draft(g)) })).filter((c) => Object.keys(c.data).length > 0);

  // The order checkout will try them in, as the drafts stand (only those that can take a payment).
  const order = [...gateways]
    .filter((g) => draft(g).isEnabled && g.keys[g.modeLocked ? g.mode : draft(g).mode])
    .sort((a, b) => draft(a).priority - draft(b).priority);

  const saveAll = async () => {
    setMessage(null);
    for (const { g, data } of changes) {
      try {
        await update({ id: g.id, data }).unwrap();
        setDrafts((d) => {
          const next = { ...d };
          delete next[g.id];
          return next;
        });
      } catch (err) {
        const text = (err as { data?: { message?: string } })?.data?.message || `Could not save ${g.label}`;
        return setMessage({ ok: false, text });
      }
    }
    setMessage({ ok: true, text: `Saved. Checkout now uses: ${order.map((g) => g.label).join(" → ") || "no gateway (online payment is off)"}` });
  };

  if (isLoading) return <div className="rounded-2xl border bg-white p-8 dark:bg-slate-900"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div>;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Landmark className="h-6 w-6 text-sky-600" />
          <div>
            <h2 className="font-bold text-slate-950 dark:text-white">Payment gateways</h2>
            <p className="text-xs text-slate-500">Lower number is tried first; when it is off, has no keys or is outside its limits (in rupees, for payments in rupees only), the next one takes the payment. Keys are set on the server, never here.</p>
          </div>
        </div>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-950 dark:text-slate-300">
          Checkout order: {order.length ? order.map((g) => g.label).join(" → ") : <span className="text-red-600">none — online payment is off</span>}
        </p>
      </div>

      {message && (
        <p className={cn("rounded-lg px-3 py-2 text-xs font-semibold", message.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>{message.text}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {gateways.map((g) => {
          const d = draft(g);
          const mode = g.modeLocked ? g.mode : d.mode;
          const hasKeys = g.keys[mode];
          return (
            <div key={g.id} className={cn("space-y-4 rounded-xl border p-4", d.isEnabled && hasKeys ? "border-emerald-300 dark:border-emerald-800" : "border-slate-200 dark:border-slate-700")}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-950 dark:text-white">{g.label}</h3>
                  <p className="text-[11px] text-slate-500">{g.currencies.join(", ")} · {g.countries.length ? g.countries.join(", ") : "no country uses it yet"}</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  {d.isEnabled ? "On" : "Off"}
                  <Switch checked={d.isEnabled} onCheckedChange={(v) => setDraft(g, { isEnabled: v })} aria-label={`${g.label} on or off`} />
                </label>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                {(["live", "test"] as const).map((m) => (
                  <span key={m} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1", g.keys[m] ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-slate-800")}>
                    <KeyRound className="h-3 w-3" /> {m === "live" ? "Live" : "Test"} keys {g.keys[m] ? "set" : "missing"}
                  </span>
                ))}
                {d.isEnabled && !hasKeys && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-red-700"><CircleAlert className="h-3 w-3" /> No {mode} keys: cannot be switched on</span>
                )}
                {g.active && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-1 text-white"><CheckCircle2 className="h-3 w-3" /> Taking payments</span>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>Mode</span>
                  {g.modeLocked ? (
                    <p className="flex h-11 items-center rounded-xl border border-dashed border-slate-200 px-3 text-sm font-normal text-slate-500 dark:border-slate-700">
                      {g.mode === "live" ? "Live" : "Test"} · set on the server
                    </p>
                  ) : (
                    <Select value={d.mode} onValueChange={(v) => setDraft(g, { mode: v as Draft["mode"] })}>
                      <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                        <SelectValue>{d.mode === "live" ? "Live (real money)" : "Test (sandbox)"}</SelectValue>
                      </SelectTrigger>
                      <SelectContent position="popper" className="rounded-xl">
                        <SelectItem value="live">Live (real money)</SelectItem>
                        <SelectItem value="test">Test (sandbox)</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>Priority (lower first)</span>
                  <NumberInput min={0} max={1000} emptyValue={100} value={d.priority} onValueChange={(n) => setDraft(g, { priority: n ?? 100 })} className={inputBase} aria-label={`${g.label} priority`} />
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>Minimum amount</span>
                  <NumberInput integer={false} min={0} value={d.minAmount} onValueChange={(n) => setDraft(g, { minAmount: n })} placeholder="No minimum" className={inputBase} aria-label={`${g.label} minimum amount`} />
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>Maximum amount</span>
                  <NumberInput integer={false} min={0} value={d.maxAmount} onValueChange={(n) => setDraft(g, { maxAmount: n })} placeholder="No maximum" className={inputBase} aria-label={`${g.label} maximum amount`} />
                </label>
              </div>

              {g.updatedAt && (
                <p className="text-[11px] text-slate-500">Last changed {mounted ? formatDateSafe(g.updatedAt) : ""}{g.updatedByStaffName ? ` by ${g.updatedByStaffName}` : ""}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {changes.length > 0 && <button type="button" onClick={() => { setDrafts({}); setMessage(null); }} className="rounded-lg border px-3 py-2 text-xs font-bold">Discard</button>}
        <button type="button" disabled={saving || changes.length === 0} onClick={() => void saveAll()} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {changes.length ? `Save ${changes.length} change${changes.length === 1 ? "" : "s"}` : "No changes"}
        </button>
      </div>
    </section>
  );
}
