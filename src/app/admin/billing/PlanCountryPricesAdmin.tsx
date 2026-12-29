"use client";

// Plan prices per country. A country's own price (in its currency) always wins; without one the plan shows
// India's price converted at today's rate x the country's markup (country settings: payments.planPricing).
import React from "react";
import { Globe2, Loader2, Save, Trash2 } from "lucide-react";
import { PROFILE_LIST, getCountryProfile, isDefaultCountry } from "@/config/countries";
import { inputBase } from "@/components/propertyListing/theme";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils/cn";
import { formatPlanPrice } from "@/lib/billing/planPrice";
import {
  type Plan,
  useAdminGetPlansQuery,
  useAdminRemovePlanPriceMutation,
  useAdminSavePlanPriceMutation,
} from "@/features/contactVerify/api";

const COUNTRIES = PROFILE_LIST.filter((p) => !isDefaultCountry(p.code));

type Draft = { price: number | null; originalPrice: number | null; isActive: boolean; startsAt: string; endsAt: string };

const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "");
const draftOf = (plan: Plan, cc: string): Draft => {
  const row = plan.prices?.find((r) => r.countryCode === cc);
  return row
    ? { price: row.price, originalPrice: row.originalPrice, isActive: row.isActive, startsAt: day(row.startsAt), endsAt: day(row.endsAt) }
    : { price: null, originalPrice: null, isActive: true, startsAt: "", endsAt: "" };
};

const SOURCE_LABEL: Record<string, string> = {
  country: "Own price",
  converted: "Converted from India",
  base: "Plan price",
  hidden: "Not offered",
};

export function PlanCountryPricesAdmin() {
  const [country, setCountry] = React.useState<string>(COUNTRIES.find((c) => c.code === "US")?.code ?? COUNTRIES[0].code);
  const profile = getCountryProfile(country);
  const currency = profile.money.currency;
  const { data: plans = [], isFetching } = useAdminGetPlansQuery({ country });
  const [savePrice, { isLoading: saving }] = useAdminSavePlanPriceMutation();
  const [removePrice, { isLoading: removing }] = useAdminRemovePlanPriceMutation();
  const [drafts, setDrafts] = React.useState<Record<number, Draft>>({});
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);

  const clearDraft = (id: number) =>
    setDrafts((d) => {
      const next = { ...d };
      delete next[id];
      return next;
    });
  const draft = (plan: Plan) => drafts[plan.id] ?? draftOf(plan, country);
  const setDraft = (plan: Plan, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [plan.id]: { ...draft(plan), ...patch } }));

  const changeCountry = (cc: string) => {
    setCountry(cc);
    setDrafts({});
    setMessage(null);
  };

  const save = async (plan: Plan) => {
    const d = draft(plan);
    if (d.price == null) return setMessage({ ok: false, text: `Enter a price for ${plan.name}` });
    setMessage(null);
    try {
      await savePrice({
        planId: plan.id,
        country,
        data: {
          price: d.price,
          originalPrice: d.originalPrice || null,
          currencyCode: currency,
          isActive: d.isActive,
          startsAt: d.startsAt ? new Date(`${d.startsAt}T00:00:00`).toISOString() : null,
          endsAt: d.endsAt ? new Date(`${d.endsAt}T23:59:59`).toISOString() : null,
        },
      }).unwrap();
      clearDraft(plan.id);
      setMessage({ ok: true, text: `${plan.name}: ${profile.name} price saved` });
    } catch (e: unknown) {
      const text = (e as { data?: { message?: string } })?.data?.message ?? "Could not save the price";
      setMessage({ ok: false, text });
    }
  };

  const remove = async (plan: Plan) => {
    setMessage(null);
    await removePrice({ planId: plan.id, country }).unwrap();
    clearDraft(plan.id);
    setMessage({ ok: true, text: `${plan.name}: back to the converted price in ${profile.name}` });
  };

  const rule = profile.payments.planPricing;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Globe2 className="h-6 w-6 text-sky-600" />
          <div>
            <h2 className="font-bold text-slate-950 dark:text-white">Plan prices by country</h2>
            <p className="text-xs text-slate-500">
              India uses each plan&apos;s own price. Another country uses its own price when you set one; otherwise{" "}
              {rule.whenNotSet === "hide"
                ? "paid plans are not offered there."
                : rule.sameAs
                ? `the same price as ${getCountryProfile(rule.sameAs).name}, charged in ${getCountryProfile(rule.sameAs).money.currency}.`
                : `India's price converted at today's rate${rule.markup !== 1 ? ` × ${rule.markup}` : ""}.`}
            </p>
          </div>
        </div>
        <div className="w-full sm:w-64">
          <Select value={country} onValueChange={changeCountry}>
            <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
              <SelectValue>{`${profile.flag} ${profile.name} · ${currency}`}</SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72 rounded-xl">
              {COUNTRIES.map((c) => (
                <SelectItem key={c.code} value={c.code}>{`${c.flag} ${c.name} · ${c.money.currency}`}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {message && (
        <p className={cn("rounded-lg px-3 py-2 text-xs font-semibold", message.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>{message.text}</p>
      )}

      {isFetching && !plans.length ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin" />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {plans.map((plan) => {
            const d = draft(plan);
            const own = plan.prices?.find((r) => r.countryCode === country);
            const free = (plan.basePrice ?? plan.price) <= 0;
            return (
              <div key={plan.id} className={cn("space-y-3 rounded-xl border p-4 dark:border-slate-700", plan.isActive === false && "opacity-60")}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{plan.name}{plan.isActive === false ? " (inactive)" : ""}</p>
                    <p className="text-[11px] text-slate-500">India: {formatPlanPrice(plan.basePrice ?? 0, plan.baseCurrencyCode ?? "INR")}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-slate-900 dark:text-white">{free ? "Free" : formatPlanPrice(plan.price, plan.currencyCode)}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{SOURCE_LABEL[plan.priceSource ?? "base"]} · shown now</p>
                  </div>
                </div>

                {free ? (
                  <p className="text-[11px] text-slate-500">Free plans stay free everywhere.</p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1 text-[11px] font-semibold text-slate-600">
                        Price ({currency})
                        <NumberInput integer={false} min={0} value={d.price} onValueChange={(n) => setDraft(plan, { price: n })} placeholder={String(plan.price)} className={inputBase} />
                      </label>
                      <label className="space-y-1 text-[11px] font-semibold text-slate-600">
                        Was price (optional)
                        <NumberInput integer={false} min={0} value={d.originalPrice} onValueChange={(n) => setDraft(plan, { originalPrice: n })} className={inputBase} />
                      </label>
                      <label className="space-y-1 text-[11px] font-semibold text-slate-600">
                        Sale starts (optional)
                        <input type="date" value={d.startsAt} onChange={(e) => setDraft(plan, { startsAt: e.target.value })} className={inputBase} />
                      </label>
                      <label className="space-y-1 text-[11px] font-semibold text-slate-600">
                        Sale ends (optional)
                        <input type="date" value={d.endsAt} onChange={(e) => setDraft(plan, { endsAt: e.target.value })} className={inputBase} />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <Switch checked={d.isActive} onCheckedChange={(v) => setDraft(plan, { isActive: v })} />
                        Use this price
                      </label>
                      <div className="flex gap-2">
                        {own && (
                          <button type="button" disabled={removing} onClick={() => void remove(plan)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold text-slate-600">
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        )}
                        <button type="button" disabled={saving || d.price == null} onClick={() => void save(plan)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                          {own ? "Update" : "Set price"}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
