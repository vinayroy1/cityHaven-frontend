"use client";

import React from "react";
import {
  usePropertySearchInfinite,
  useFlatmatesSearchInfinite,
} from "@/features/propertyListing/useQueries";
import type { PropertySearchItem } from "@/types/propertySearch.types";
import type { FlatmateListing } from "@/types/flatmate.types";
import {
  applyClientRefinements,
  applyFlatmateRefinements,
  hasClientRefinements,
  toApiParams,
  type SearchState,
} from "./searchQuery";
import { subTypeSlugToId } from "./searchConfig";
import { useCountryCode } from "@/lib/country/countryStore";
import { DEFAULT_COUNTRY } from "@/config/countries";
import { pagingLimitOf, type PagingLimit } from "@/components/common/PagingLimitNote";

const BASE_PAGE_SIZE = 12;
const REFINE_PAGE_SIZE = 12; // API max per request
const MAX_AUTO_PAGES = 5;
const MIN_VISIBLE_TARGET = 6;

export type SearchResults = {
  visible: (PropertySearchItem | FlatmateListing)[];
  fetchedCount: number;
  total?: number;
  refining: boolean;
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  isError: boolean;
  errorMessage?: string;
  fetchNextPage: () => void;
  refetch: () => void;
  isFlatmate: boolean;
  /** Backend stopped paging on purpose (no city, or a logged-out visitor's page limit). */
  pagingLimit: PagingLimit | null;
};

export function useSearchResults(
  state: SearchState,
  serverItems?: (PropertySearchItem | FlatmateListing)[],
  serverTotal?: number,
  /** Country the server searched in (the URL's, else India). */
  serverCountry?: string | null,
): SearchResults {
  const isFlatmate = state.intent === "FLATMATE";
  const refining = hasClientRefinements(state);

  const portalCountry = useCountryCode();
  // Without a city the list is the visitor's country's, but the server only knows the URL's: a visitor from
  // another country sees the loading cards, not that country's listings.
  const serverFits =
    !!state.cityName || state.localities.length > 0 || (serverCountry || DEFAULT_COUNTRY).toUpperCase() === portalCountry;
  const initialItems = serverFits ? serverItems : undefined;
  const initialTotal = serverFits ? serverTotal : undefined;
  const propertyApiParams = React.useMemo(() => {
    const params = toApiParams(state, refining ? REFINE_PAGE_SIZE : BASE_PAGE_SIZE) as Record<string, any>;
    // No city/locality chosen: stay inside the portal country. A named city decides on its own
    // (so /buy/kathmandu still works while India is selected).
    if (!state.cityName && state.localities.length === 0) params.countryCode = portalCountry;
    return params;
  }, [state, refining, portalCountry]);

  const flatmateApiParams = React.useMemo(() => {
    if (!isFlatmate) return undefined;
    const params: Record<string, any> = {
      pageSize: 12,
    };
    if (state.cityName) params.city = state.cityName;
    if (state.localities.length > 0) params.locality = state.localities[0].label;
    if (state.priceMin != null) params.budgetMin = state.priceMin;
    if (state.priceMax != null) params.budgetMax = state.priceMax;
    if (state.refine.flatmateMode?.length === 1) params.mode = state.refine.flatmateMode[0];
    if (state.refine.roomType?.length === 1) params.roomType = state.refine.roomType[0];
    // "Any …" options mean no restriction; the API matches a concrete value.
    if (state.refine.gender?.length === 1 && !/^any/i.test(state.refine.gender[0])) {
      params.gender = state.refine.gender[0].replace(/\s+Only$/i, "");
    }
    if (state.refine.diet?.length === 1 && !/^any/i.test(state.refine.diet[0])) {
      params.preferredDiet = state.refine.diet[0];
    }
    if (state.refine.furnishing?.length === 1) params.furnishing = state.refine.furnishing[0];
    if (state.refine.bhkTypes?.length === 1) {
      const match = state.refine.bhkTypes[0].match(/\d+/);
      if (match) params.bhk = Number(match[0]);
    }
    if (state.refine.lifestyle?.length === 1) {
      const rule = state.refine.lifestyle[0];
      if (rule === "PET_FRIENDLY") params.petsAllowed = true;
      if (rule === "NON_SMOKER") params.smokingAllowed = false;
      if (rule === "SMOKING_ALLOWED") params.smokingAllowed = true;
      if (rule === "DRINKING_ALLOWED") params.drinkingAllowed = true;
    }
    if (!state.cityName && state.localities.length === 0) params.countryCode = portalCountry;
    return params;
  }, [isFlatmate, state, portalCountry]);

  const propertyQuery = usePropertySearchInfinite(propertyApiParams, { enabled: !isFlatmate });
  const flatmateQuery = useFlatmatesSearchInfinite(flatmateApiParams, { enabled: isFlatmate });

  const activeQuery = isFlatmate ? flatmateQuery : propertyQuery;

  const visible = React.useMemo(() => {
    if (isFlatmate) {
      // Server-rendered items only stand in until the first client response;
      // an empty response is a real empty result, not a reason to show them.
      const items = (flatmateQuery.items || []) as FlatmateListing[];
      const source = flatmateQuery.data ? items : (initialItems as FlatmateListing[] | undefined) ?? [];
      return refining ? applyFlatmateRefinements(source, state) : source;
    }
    const items = (propertyQuery.items || []) as PropertySearchItem[];
    const source = propertyQuery.data ? items : (initialItems as PropertySearchItem[] | undefined) ?? [];
    return refining
      ? applyClientRefinements(source, state, subTypeSlugToId)
      : source;
  }, [isFlatmate, flatmateQuery.data, flatmateQuery.items, propertyQuery.data, propertyQuery.items, initialItems, refining, state]);

  // When client refinement hides most of a page, pull more pages automatically
  // (bounded) so the user doesn't see a near-empty list.
  const autoPagesRef = React.useRef(0);
  React.useEffect(() => {
    autoPagesRef.current = 0;
  }, [propertyApiParams, flatmateApiParams]);

  React.useEffect(() => {
    if (!refining || !activeQuery.hasNextPage || activeQuery.isFetchingNextPage || activeQuery.isFetching) return;
    if (visible.length >= MIN_VISIBLE_TARGET) return;
    if (autoPagesRef.current >= MAX_AUTO_PAGES) return;
    autoPagesRef.current += 1;
    activeQuery.fetchNextPage();
  }, [refining, activeQuery.hasNextPage, activeQuery.isFetchingNextPage, activeQuery.isFetching, visible.length, activeQuery.fetchNextPage]);

  return {
    visible,
    fetchedCount: activeQuery.items.length || (initialItems?.length ?? 0),
    total: activeQuery.total ?? initialTotal,
    refining,
    isLoading:
      activeQuery.isFetching &&
      !activeQuery.isFetchingNextPage &&
      activeQuery.items.length === 0 &&
      (!initialItems || initialItems.length === 0),
    isFetchingNextPage: activeQuery.isFetchingNextPage,
    hasNextPage: activeQuery.hasNextPage,
    isError: activeQuery.isError,
    errorMessage: activeQuery.error instanceof Error ? activeQuery.error.message : undefined,
    fetchNextPage: activeQuery.fetchNextPage,
    refetch: activeQuery.refetch,
    isFlatmate,
    pagingLimit: pagingLimitOf((activeQuery.data?.pages as unknown[] | undefined)?.at(-1)),
  };
}
