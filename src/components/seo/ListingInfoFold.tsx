"use client";

import React, { useEffect, useId, useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { cn } from "@/components/ui/utils";

/** Controls a person uses to fill a form (a tap on a chip counts, as well as typing). */
const CONTROL = "button, input, textarea, select, label, [role='combobox'], [role='option'], [role='radio'], [role='checkbox'], [role='switch']";

/**
 * The guides, FAQs and local info under a listing form. Shown in full when the page loads (that is what
 * search engines render, so nothing is lost for SEO). Once the visitor starts filling the form (inside an
 * element marked `data-listing-form`), it folds into one "Need help?" bar so the page reads as just the
 * form. The content stays in the HTML (only hidden), and the bar opens it again.
 */
export function ListingInfoFold({
  children,
  className,
  barClassName,
}: {
  children: React.ReactNode;
  className?: string;
  /** Lines the "Need help?" bar up with the form column (e.g. past a desktop side rail). */
  barClassName?: string;
}) {
  const [started, setStarted] = useState(false);
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (started) return;
    const onAct = (e: Event) => {
      const t = e.target as Element | null;
      if (!t?.closest?.("[data-listing-form]") || t.closest("header, nav")) return;
      if (e.type === "click" && !t.closest(CONTROL)) return;
      setStarted(true);
    };
    document.addEventListener("click", onAct, true);
    document.addEventListener("input", onAct, true);
    return () => {
      document.removeEventListener("click", onAct, true);
      document.removeEventListener("input", onAct, true);
    };
  }, [started]);

  const folded = started && !open;

  return (
    <div className={cn("relative", className)}>
      {started ? (
        <div className="mx-auto w-full max-w-6xl px-3 pt-1 pb-4 sm:px-6 sm:pt-4 lg:px-8">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
            className={cn(
              "flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-left shadow-xs transition hover:border-slate-300 hover:bg-white sm:px-5 sm:py-4 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700",
              barClassName,
            )}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
              <HelpCircle className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
                {open ? "Hide help & FAQs" : "Need help listing?"}
              </span>
              <span className="block text-[13px] text-slate-500 sm:text-sm dark:text-slate-400">
                How it works, FAQs and local tips
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-rose-600 dark:text-rose-400">
              <span className="max-[359px]:sr-only">{open ? "Hide" : "Show"}</span>
              <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
            </span>
          </button>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
            Listing form ends above · Helpful info below
            <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
          </div>
        </div>
      )}
      <div id={panelId} hidden={folded}>
        {children}
      </div>
    </div>
  );
}
