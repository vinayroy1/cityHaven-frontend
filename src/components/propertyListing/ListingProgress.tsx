"use client";

import React from "react";
import { cn } from "@/components/ui/utils";

const leftText = (left: number, minutes: number) =>
  left === 0 ? "Ready to post" : `${left} ${left === 1 ? "detail" : "details"} left · About ${minutes} min`;

/** Phones: how much is left, always in view at the top. */
export function ListingProgressBar({ title, total, left, minutes }: { title: string; total: number; left: number; minutes: number }) {
  const pct = total ? Math.round(((total - left) / total) * 100) : 100;
  return (
    <div className="sticky top-0 z-30 -mx-3 border-b border-slate-200 bg-white/90 px-3 py-2.5 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden dark:border-slate-800 dark:bg-slate-950/90">
      <div className="flex items-baseline justify-between gap-3">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
        <p className={cn("shrink-0 text-xs font-medium", left === 0 ? "text-emerald-700 dark:text-emerald-400" : "text-slate-600 dark:text-slate-400")}>
          {leftText(left, minutes)}
        </p>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
        role="progressbar"
        aria-label="Required details filled"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
