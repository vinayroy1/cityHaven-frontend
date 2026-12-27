"use client";

import React from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import type { FormValues, SectionConfig } from "@/features/propertyListing/formConfig/types";
import { SectionRenderer } from "./SectionRenderer";

/**
 * The optional part of a new listing. Amber sets it apart: rose means required and green means chosen on this page.
 * No list or count of what's inside: that reads as steps still to do.
 */
export function MoreDetails({
  sections,
  values,
  open,
  onOpenChange,
}: {
  sections: SectionConfig[];
  values: FormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="flex w-full items-center gap-2.5 rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 p-3.5 text-left shadow-sm transition hover:border-amber-400 sm:gap-3 sm:p-4 dark:border-amber-700/70 dark:from-amber-950/40 dark:to-slate-900"
      >
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-amber-950 sm:h-10 sm:w-10 dark:bg-amber-500">
          <Sparkles className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold leading-snug text-slate-900 sm:text-lg dark:text-white">
            Add more details
          </span>
          <span className="block text-[13px] text-slate-700 sm:text-sm dark:text-slate-300">Get better visibility and better enquiries (optional)</span>
        </span>
        {open ? (
          <ChevronDown className="h-5 w-5 shrink-0 rotate-180 text-amber-800 dark:text-amber-300" aria-hidden />
        ) : (
          <span className="inline-flex h-10 shrink-0 items-center rounded-xl bg-slate-900 px-3.5 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
            Add
          </span>
        )}
      </button>

      {open && sections.map((section) => <SectionRenderer key={section.id} section={section} values={values} />)}
    </div>
  );
}
