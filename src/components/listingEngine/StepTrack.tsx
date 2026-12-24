"use client";

import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * Numbered steps with their names, in one row (property-listing style): done = green tick,
 * current = dark, ahead = grey. Visited steps are tappable. Scrolls sideways when there are many.
 */
export function StepTrack({
  steps,
  current,
  maxVisited,
  onNavigate,
  errorStepId,
  className,
}: {
  steps: ReadonlyArray<{ id: string; label: string }>;
  current: number;
  maxVisited: number;
  onNavigate: (index: number) => void;
  errorStepId?: string;
  className?: string;
}) {
  // Few steps: share the row and shorten names with "…"; many: keep full names and scroll.
  const fit = steps.length <= 3;
  return (
    <ol
      aria-label="Steps"
      className={cn("flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}
    >
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const reachable = i <= maxVisited;
        const warn = errorStepId === s.id;
        return (
          <React.Fragment key={s.id}>
            {i > 0 && <li aria-hidden className={cn("h-px shrink-0", fit ? "w-3 sm:w-8" : "w-4 flex-1", i <= current ? "bg-emerald-400" : "bg-slate-200 dark:bg-slate-700")} />}
            <li className={fit ? "min-w-0 flex-1" : "shrink-0"}>
              <button
                type="button"
                disabled={!reachable}
                onClick={() => reachable && !active && onNavigate(i)}
                aria-current={active ? "step" : undefined}
                aria-label={`Step ${i + 1}: ${s.label}`}
                className={cn("flex max-w-full items-center gap-2 rounded-2xl py-1 pl-1 pr-3 transition", active ? "bg-slate-100 dark:bg-slate-800" : reachable ? "hover:bg-slate-50 dark:hover:bg-slate-900" : "opacity-50")}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    warn
                      ? "border-amber-500 bg-amber-500 text-white"
                      : done
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : active
                          ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                          : "border-slate-300 bg-white text-slate-400 dark:border-slate-600 dark:bg-slate-900",
                  )}
                >
                  {done && !warn ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className={cn("min-w-0 text-left text-[13px] font-semibold leading-tight sm:text-sm", fit ? "line-clamp-2" : "whitespace-nowrap", active ? "text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-300")}>{s.label}</span>
              </button>
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}
