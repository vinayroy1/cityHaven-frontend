"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { formatMoneyShort } from "@/lib/money";

type Props = { price: number; currencyCode?: string | null };

const DOWN = { min: 0, max: 90, step: 1 };
const TENURE = { min: 1, max: 30, step: 1 };
const RATE = { min: 5, max: 20, step: 0.05 };
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** One input: label, a typed value with its unit, and a slider over the same range. */
function Field({ label, hint, value, unit, min, max, step, onChange, decimals = 0 }: {
  label: string; hint?: string; value: number; unit: string; min: number; max: number; step: number;
  onChange: (v: number) => void; decimals?: number;
}) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const n = Number(text.replace(/[^\d.]/g, ""));
    if (text.trim() !== "" && Number.isFinite(n)) onChange(clamp(Number(n.toFixed(decimals)), min, max));
    setText(null);
  };
  const id = `emi-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}
          {hint && <span className="ml-1.5 font-normal text-slate-400 dark:text-slate-500">{hint}</span>}
        </label>
        <div className="flex h-8 items-center rounded-lg border border-slate-200 bg-slate-50 pr-2.5 text-sm font-semibold text-slate-900 focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus-within:ring-rose-500/20">
          <input
            id={id}
            inputMode="decimal"
            value={text ?? value.toFixed(decimals)}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
            className="w-14 bg-transparent px-2.5 text-right outline-none"
          />
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{unit}</span>
        </div>
      </div>
      <Slider tone="plain" min={min} max={max} step={step} value={[value]} onValueChange={(v) => onChange(v[0])} aria-label={label} className="py-2.5 sm:py-2.5" />
      <div className="flex justify-between text-[10px] font-medium text-slate-400 dark:text-slate-500"><span>{min}{unit}</span><span>{max}{unit}</span></div>
    </div>
  );
}

/** Monthly EMI estimate for a sale listing, seeded from its asking price. */
export function PropertyEmiCard({ price, currencyCode }: Props) {
  const currency = currencyCode || "INR";
  const money = (n: number) => formatMoneyShort(Math.round(n), currency, { decimals: "trim" }) || "—";
  const [downPct, setDownPct] = useState(20);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);

  const { loan, down, emi, interest, total, loanShare } = useMemo(() => {
    const down = (price * downPct) / 100;
    const loan = price - down;
    const n = Math.max(years * 12, 1);
    const r = rate / 1200;
    const g = Math.pow(1 + r, n);
    const emi = r === 0 ? loan / n : (loan * r * g) / (g - 1);
    const total = emi * n;
    const interest = Math.max(total - loan, 0);
    return { loan, down, emi, interest, total, loanShare: total > 0 ? (loan / total) * 100 : 100 };
  }, [price, downPct, rate, years]);


  return (
    <section aria-labelledby="emi-title" className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-3 border-b border-zinc-100 px-5 py-4 dark:border-slate-800">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"><Calculator className="h-4 w-4" /></span>
        <div className="min-w-0">
          <h2 id="emi-title" className="text-sm font-semibold text-slate-900 dark:text-white">EMI calculator</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">For the asking price of {money(price)}</p>
        </div>
      </div>

      <div className="px-5 pt-5">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Estimated monthly EMI</p>
        <p className="mt-1 flex items-baseline gap-1.5" aria-live="polite">
          <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{money(emi)}</span>
          <span className="text-sm text-slate-500 dark:text-slate-400">/ month</span>
        </p>

        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-rose-100 dark:bg-rose-500/20" role="img" aria-label={`Loan ${Math.round(loanShare)}% and interest ${100 - Math.round(loanShare)}% of the total paid`}>
          <div className="h-full rounded-full bg-rose-600 transition-[width] duration-300" style={{ width: `${loanShare}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-600" />Loan {money(loan)}</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-200 dark:bg-rose-500/40" />Interest {money(interest)}</span>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5">
        <Field label="Down payment" hint={money(down)} value={downPct} unit="%" {...DOWN} onChange={setDownPct} />
        <Field label="Loan tenure" hint={`${years * 12} months`} value={years} unit=" yrs" {...TENURE} onChange={setYears} />
        <Field label="Interest rate" hint="banks ~8.4–9.5%" value={rate} unit="%" {...RATE} decimals={2} onChange={(v) => setRate(Math.round(v * 100) / 100)} />
      </div>

      <dl className="mx-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-100 bg-zinc-100 text-xs dark:border-slate-800 dark:bg-slate-800">
        <div className="bg-white p-3 dark:bg-slate-900"><dt className="text-slate-500 dark:text-slate-400">Loan amount</dt><dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{money(loan)}</dd></div>
        <div className="bg-white p-3 dark:bg-slate-900"><dt className="text-slate-500 dark:text-slate-400">Total payable</dt><dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{money(total)}</dd></div>
      </dl>

      <div className="p-5">
        <Link href="/home-loans" className="group flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700">
          Check loan eligibility <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
        <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">Indicative only. Final EMI depends on the bank.</p>
      </div>
    </section>
  );
}
