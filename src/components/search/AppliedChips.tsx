"use client";

import { displayWord } from "@/lib/countryWords";
import { useSearchCountry } from "./searchCountry";
import React from "react";
import { X } from "lucide-react";
import {
  clearAllFilters,
  describeFilters,
  type SearchState,
} from "./searchQuery";
import { FURNISHING_OPTIONS, POSTED_BY_OPTIONS, FOOD_OPTIONS, budgetConfig } from "./searchConfig";
import { propertySubTypes } from "@/app/propertySearch/data";

const subTypeLabel = (slug: string) =>
  propertySubTypes.find((s) => s.slug === slug)?.name ?? slug;
const furnishingLabel = (v: string) => FURNISHING_OPTIONS.find((o) => o.value === v)?.label ?? v;
const postedAsLabel = (v: string) => POSTED_BY_OPTIONS.find((o) => o.value === v)?.label ?? v;
const foodLabel = (v: string) => FOOD_OPTIONS.find((o) => o.value === v)?.label ?? v;

export function AppliedChips({
  state,
  onChange,
}: {
  state: SearchState;
  onChange: (next: SearchState) => void;
}) {
  const country = useSearchCountry(state.cityName);
  const chips = describeFilters(state, {
    subType: subTypeLabel,
    furnishing: furnishingLabel,
    postedAs: postedAsLabel,
    food: foodLabel,
    money: (value) => `${budgetConfig(state, country).format(value)}${budgetConfig(state, country).monthly ? " / month" : ""}`,
  });

  if (!chips.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          aria-label={`Remove ${displayWord(chip.label, country)}`}
          onClick={() => onChange(chip.remove(state))}
          className="group inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-2 text-[13px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-700"
        >
          {displayWord(chip.label, country)}
          <X className="h-3.5 w-3.5 text-slate-400 transition group-hover:text-slate-700 dark:group-hover:text-slate-200" />
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(clearAllFilters(state))}
        className="text-[13px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
      >
        Clear all
      </button>
    </div>
  );
}
