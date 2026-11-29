import React from "react";
import { CalendarClock, Sparkles } from "lucide-react";
import { formatMoneyShort } from "@/lib/money";

type TransactionCardProps = {
  transactionType?: string | null;
  ownershipType?: string | null;
  listingType?: string | null;
  deposit?: number | null;
  currencyCode?: string | null;
};

function formatEnum(value?: string | null) {
  if (!value) return "";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatMoney(value?: number | null, currency?: string | null) {
  if (!value && value !== 0) return null;
  return formatMoneyShort(value, currency || "INR");
}

export function TransactionCard({ transactionType, ownershipType, listingType, deposit, currencyCode }: TransactionCardProps) {
  const isPg = listingType === "PG";
  const heading = isPg
    ? "Monthly Stay / Rental"
    : [formatEnum(transactionType), formatEnum(ownershipType)].filter(Boolean).join(" · ") || "Transaction details";
  const depositText = formatMoney(deposit, currencyCode);

  return (
    <div className="border-t border-zinc-200 py-5 dark:border-slate-800">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
            {isPg ? "Accommodation" : "Transaction"}
          </p>
          <p className="text-base font-semibold text-slate-900 dark:text-white">{heading}</p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {depositText
              ? `Security Deposit ${depositText}`
              : listingType?.toUpperCase() === "SELL"
              ? "Confirm the final price, registration and transfer charges with the owner"
              : "Confirm rent and deposit terms with owner"}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
          {isPg ? "PG / Lodge" : formatEnum(listingType) || "Listed"}
        </span>
      </div>
      <div className="mt-4 grid gap-3 text-sm text-slate-700 dark:text-slate-300">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-1 h-4 w-4 text-amber-500" />
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">Before you decide</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isPg
                ? "Confirm room sharing, food/mess schedule, electricity terms, and gate closing rules."
                : "Confirm the total charges and review ownership documents with the advertiser."}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <CalendarClock className="mt-1 h-4 w-4 text-sky-600 dark:text-sky-400" />
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">Plan a visit</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isPg
                ? "Connect with the property manager to check bed availability and inspect facilities."
                : "View the contact and call to confirm availability, the exact address and a visit time."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
