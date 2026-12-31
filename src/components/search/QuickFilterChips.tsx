"use client";

import { displayWord } from "@/lib/countryWords";
import { useSearchCountry } from "./searchCountry";
import React from "react";
import { SlidersHorizontal, ChevronDown } from "lucide-react";
import { Chip } from "./Chip";
import { countActiveFilters, type SearchState } from "./searchQuery";
import { filterSectionsFor, budgetConfig } from "./searchConfig";

type Props = {
  state: SearchState;
  onOpenFilters: (focusKey?: string) => void;
};

function summarise(state: SearchState, key: string, country: string): string | null {
  switch (key) {
    case "budget": {
      if (state.priceMin == null && state.priceMax == null) return null;
      const config = budgetConfig(state, country);
      const lo = state.priceMin != null ? config.format(state.priceMin) : "Any";
      const hi = state.priceMax != null ? config.format(state.priceMax) : "Any";
      return `${lo}–${hi}${config.monthly ? " / month" : ""}`;
    }
    case "bedrooms":
      return state.bedroomsMin != null ? `${state.bedroomsMin}+ BHK` : null;
    case "bathrooms":
      return state.refine.bathroomsMin != null ? `${state.refine.bathroomsMin}+ Bath` : null;
    case "area":
      return state.refine.areaMin != null || state.refine.areaMax != null ? "Area" : null;
    case "subType":
      return state.refine.subType.length ? `Type · ${state.refine.subType.length}` : null;
    case "transaction":
      return state.transaction === "SELL" ? "Buy" : state.transaction === "RENT" ? "Rent / Lease" : null;
    case "furnishing":
      return state.refine.furnishing.length ? `Furnishing · ${state.refine.furnishing.length}` : null;
    case "postedAs":
      return state.refine.postedAs.length ? `Posted by · ${state.refine.postedAs.length}` : null;
    case "food":
      return state.refine.food?.length ? `Food · ${state.refine.food.length}` : null;
    case "flatmateMode":
      return state.refine.flatmateMode?.length ? `Mode · ${state.refine.flatmateMode.length}` : null;
    case "roomType":
      return state.refine.roomType?.length ? `Room · ${state.refine.roomType.length}` : null;
    case "gender":
      return state.refine.gender?.length ? `Gender · ${state.refine.gender.length}` : null;
    case "diet":
      return state.refine.diet?.length ? `Diet · ${state.refine.diet.length}` : null;
    case "lifestyle":
      return state.refine.lifestyle?.length ? `Lifestyle · ${state.refine.lifestyle.length}` : null;
    case "workspacePlan":
      return state.refine.workspacePlan?.length ? `Workspace · ${state.refine.workspacePlan.length}` : null;
    case "teamSize":
      return state.refine.teamSize?.length ? "Team size" : null;
    case "open24x7":
      return state.refine.open24x7?.length ? "24×7" : null;
    case "bhkTypes":
      return state.refine.bhkTypes?.length ? `BHK · ${state.refine.bhkTypes.length}` : null;
    case "saleType":
      return state.refine.saleType?.length
        ? state.refine.saleType.length === 1
          ? state.refine.saleType[0] === "NEW_BOOKING" ? "New booking" : "Resale"
          : "Resale + New"
        : null;
    case "possessionStatus":
      return state.refine.possessionStatus?.length ? `Possession · ${state.refine.possessionStatus.length}` : null;
    case "amenities":
      return state.refine.amenities?.length ? `Amenities · ${state.refine.amenities.length}` : null;
    case "gatedCommunity":
      return state.refine.gatedCommunity?.length ? "Gated Society" : null;
    default:
      return null;
  }
}

const DEFAULT_LABELS: Record<string, string> = {
  budget: "Budget",
  bedrooms: "BHK",
  bhkTypes: "BHK",
  bathrooms: "Bathrooms",
  area: "Area",
  subType: "Property type",
  food: "Food & Mess",
  furnishing: "Furnishing",
  transaction: "Buy / Rent",
  postedAs: "Posted by",
  possessionStatus: "Possession",
  saleType: "Resale / New",
  amenities: "Amenities",
  gatedCommunity: "Gated Society",
  flatmateMode: "Mode",
  roomType: "Room type",
  gender: "Gender",
  diet: "Diet",
  lifestyle: "Lifestyle",
};

export function QuickFilterChips({ state, onOpenFilters }: Props) {
  const country = useSearchCountry(state.cityName);
  const sections = filterSectionsFor(state.intent, state.refine, country);
  const count = countActiveFilters(state);

  return (
    <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <Chip size="sm" showCheck={false} selected={count > 0} onClick={() => onOpenFilters()}>
        <SlidersHorizontal className="h-3.5 w-3.5" />
        All filters{count > 0 ? ` · ${count}` : ""}
      </Chip>

      {sections.map((section) => {
        const active = summarise(state, section.key, country);
        return (
          <Chip
            key={section.key}
            size="sm"
            showCheck={false}
            selected={!!active}
            onClick={() => onOpenFilters(section.key)}
          >
            {displayWord(active ?? DEFAULT_LABELS[section.key] ?? section.title, country)}
            <ChevronDown className="h-3.5 w-3.5 opacity-50" />
          </Chip>
        );
      })}
    </div>
  );
}
