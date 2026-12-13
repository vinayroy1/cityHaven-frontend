"use client";

// "Posting costs 50 credits · You have 5 · Buy credits": shown before the last button of a paid flow, so
// running short is known (and fixed) before pressing it, not after. Hidden for signed-out visitors and
// when the action is free.

import { Coins } from "lucide-react";
import { useMeQuery } from "@/features/auth/api";
import { useActionPrice } from "@/features/billing/useActionPrice";
import { requestBuyCredits } from "@/lib/buyCredits";
import { isLoggedIn } from "@/lib/quickSignup";

export function CreditCostNote({
  action,
  label,
  what,
  className = "",
}: {
  /** Credit action key from admin billing (PROPERTY_POST, FLATMATE_POST, …). */
  action: string;
  /** "Posting this listing". */
  label: string;
  /** For the buy popup title: "post this listing". */
  what: string;
  className?: string;
}) {
  const loggedIn = isLoggedIn();
  const { data: me } = useMeQuery(undefined, { skip: !loggedIn });
  const price = useActionPrice(action, { credits: 0, days: 0 });
  if (!loggedIn || !me || price.credits <= 0) return null;
  const credits = me.credits ?? 0;
  const short = credits < price.credits;
  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-2 text-xs ${
        short
          ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
      } ${className}`}
    >
      <Coins className="h-4 w-4 shrink-0 text-amber-500" />
      <span>
        {label} costs <strong>{price.credits} credits</strong>
        {price.days ? ` for ${price.days} days` : ""}. You have <strong>{credits}</strong>.
      </span>
      {short && (
        <button
          type="button"
          onClick={() => void requestBuyCredits({ needed: price.credits, credits, what })}
          className="font-bold text-rose-600 underline underline-offset-2 hover:text-rose-700 dark:text-rose-400"
        >
          Buy credits
        </button>
      )}
    </div>
  );
}
