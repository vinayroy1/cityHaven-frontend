"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * Whether an element is on screen. Used so the fixed mobile action bar can step aside while the
 * in-page end-of-step card (same buttons) is visible: one clear Continue at a time.
 */
export function useInView(threshold = 0.4) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold });
    io.observe(el);
    return () => {
      io.disconnect();
      setInView(false);
    };
  }, [el, threshold]);
  return [setEl, inView] as const;
}

type Action = { label: string; onClick: () => void; busy?: boolean; disabled?: boolean };

/** End of a form step, right under the last field: where users land when they scroll down. */
export function StepEndCard({
  innerRef,
  step,
  total,
  isLast,
  title,
  hint,
  primary,
  secondary,
  onBack,
  className,
}: {
  innerRef?: (el: HTMLElement | null) => void;
  step: number;
  total: number;
  isLast?: boolean;
  title?: string;
  hint?: React.ReactNode;
  primary: Action;
  secondary?: Action;
  onBack?: () => void;
  className?: string;
}) {
  return (
    <div
      ref={innerRef}
      className={cn(
        "mt-6 rounded-2xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-4 sm:p-5 dark:border-rose-900/60 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          {total > 1 && (
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Step {step} of {total}
            </p>
          )}
          <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
            {title ?? (isLast ? "All set? Finish your listing" : "End of this step")}
          </p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {hint ?? (isLast ? "Review the details, then submit." : "Continue to the next step.")}
          </p>
        </div>
        <div className="flex w-full shrink-0 gap-2 sm:w-auto">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="hidden h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:inline-flex dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Back
            </button>
          )}
          {secondary && (
            <button
              type="button"
              onClick={secondary.onClick}
              disabled={secondary.disabled || secondary.busy}
              className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 sm:flex-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {secondary.busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {secondary.label}
            </button>
          )}
          <button
            type="button"
            onClick={primary.onClick}
            disabled={primary.disabled || primary.busy}
            className="inline-flex h-11 flex-[2] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-6 text-sm font-bold text-white shadow-xs hover:bg-rose-700 disabled:opacity-40 sm:flex-none sm:px-8"
          >
            {primary.busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {primary.label}
          </button>
        </div>
      </div>
    </div>
  );
}
