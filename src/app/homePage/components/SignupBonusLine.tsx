"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import { APP_CONFIG } from "@/constants/app-config";
import { formatCredits, useSignupBonus } from "@/features/contactVerify/useSignupBonus";

const noopSubscribe = () => () => {};

/**
 * Hero nudge for guests: sign up free and get the welcome credits. Hidden once logged in.
 * It is in the server HTML so it doesn't push the page down when it appears. For members the small
 * script in app/page.tsx marks <html data-member> before the first paint, which hides it until hydration.
 */
export function SignupBonusLine() {
  const bonus = useSignupBonus();
  // "unknown" only in the server HTML and the first client render, so the two match.
  const visitor = React.useSyncExternalStore<"unknown" | "guest" | "member">(
    noopSubscribe,
    () => (localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY) ? "member" : "guest"),
    () => "unknown",
  );
  if (visitor === "member" || bonus <= 0) return null;
  return (
    <div className={`mt-3 flex flex-col items-center gap-1 ${visitor === "unknown" ? "[html[data-member]_&]:hidden" : ""}`}>
      <Link
        href="/login?mode=signup&redirect=%2F"
        prefetch={false}
        className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-600 to-pink-600 py-1.5 pl-1.5 pr-4 text-xs font-bold text-white shadow-md shadow-rose-600/25 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-600/30 active:translate-y-0 sm:text-sm"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
          <Gift className="h-4 w-4" />
        </span>
        Sign up free &amp; get {formatCredits(bonus)} credits
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
      <span className="text-[11px] text-slate-500 dark:text-slate-400">Use them to unlock verified owner contacts</span>
    </div>
  );
}
