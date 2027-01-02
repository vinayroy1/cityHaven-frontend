"use client";

import React, { useState, useEffect, useRef } from "react";
import { placeDropdown } from "@/lib/ui/placeDropdown";
import { ChevronDown, MapPin, Search, X, Loader2, Plus, Check } from "lucide-react";
import {
  fetchAwasioSuggestions,
  type AwasioSuggestion,
} from "@/lib/awasioSuggestions";

import { toast } from "sonner";
import { forgetLocality, requestLocality } from "@/lib/localityRequest";
import { looksLike, useLocalityTracker } from "@/lib/useLocalityTracker";

const LOCALITY_PAGE_SIZE = 30;

export interface LocalitySelection {
  name: string;
  pincode?: string;
  lat?: number | null;
  lng?: number | null;
  isCustom?: boolean;
  /** Locality slug (suggestion id) when picked from the list. */
  slug?: string;
}

interface Props {
  value?: string;
  cityName: string;
  selectedState?: string;
  /** ISO country so same-named cities (Lalitpur IN vs NP) don't mix. */
  countryCode?: string;
  onChange?: (loc: LocalitySelection) => void;
  hasError?: boolean;
  placeholder?: string;
  multiple?: boolean;
  values?: string[];
  onValuesChange?: (values: string[]) => void;
  maxSelections?: number;
  /** Open the list from the right edge, wider than the box (for a narrow right-hand column on phones). */
  menuAlignEnd?: boolean;
  /**
   * On a listing form (not a search filter): what was typed is kept when the person taps away without choosing, is
   * offered first when nothing in the list is like it, and is sent to staff to add to the list.
   */
  forListing?: boolean;
  /** The city's list loaded: does it have any areas at all? Small towns often have none, so a form can't insist on one. */
  onAreasLoaded?: (city: string, hasAreas: boolean) => void;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ");

export function PropertyListingLocalitySelector({
  value = "",
  cityName,
  selectedState,
  countryCode = "IN",
  onChange = () => {},
  hasError = false,
  placeholder,
  multiple = false,
  values = [],
  onValuesChange,
  maxSelections = 5,
  menuAlignEnd = false,
  forListing = false,
  onAreasLoaded,
}: Props) {
  const onAreasLoadedRef = useRef(onAreasLoaded);
  useEffect(() => {
    onAreasLoadedRef.current = onAreasLoaded;
  });
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [localities, setLocalities] = useState<AwasioSuggestion[]>([]);
  const [prefetchedLocalities, setPrefetchedLocalities] = useState<AwasioSuggestion[]>([]);
  const [prefetchedHasMore, setPrefetchedHasMore] = useState(false);
  const [prefetchedPage, setPrefetchedPage] = useState(2);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  /** The city has no areas in our list at all. */
  const [noAreas, setNoAreas] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // On small screens the list can open under the bottom nav: scroll the field up so it fits.
  useEffect(() => {
    if (!isOpen || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const needed = rect.bottom + 320;
    const limit = window.innerHeight - (window.innerWidth < 1024 ? 90 : 16);
    if (needed > limit) window.scrollBy({ top: needed - limit, behavior: "smooth" });
  }, [isOpen]);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeReqRef = useRef(0);

  const isCitySelected = Boolean(cityName?.trim());
  const { picked, noCity, failed } = useLocalityTracker({
    isOpen,
    search,
    names: localities.map((l) => l.title),
    loading,
    chosen: multiple ? values.length > 0 : Boolean(value),
    city: cityName,
  });

  // 1. Prefetch localities as soon as cityName is selected or changed
  useEffect(() => {
    const cleanCity = cityName?.trim();
    if (!cleanCity) {
      setPrefetchedLocalities([]);
      setPrefetchedHasMore(false);
      setPrefetchedPage(2);
      setLocalities([]);
      setHasMore(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const reqId = ++activeReqRef.current;
    setLoading(true);
    setNoAreas(false);

    const fetchInitial = async () => {
      try {
        const res = await fetchAwasioSuggestions(cleanCity, {
          city: cleanCity,
          state: selectedState?.trim() || undefined,
          country: countryCode,
          types: ["LOCALITY"],
          page: 1,
          pageSize: LOCALITY_PAGE_SIZE,
          maxPerGroup: LOCALITY_PAGE_SIZE,
        });

        if (cancelled || reqId !== activeReqRef.current) return;

        const results = (res.data || []).filter((s) => s.type === "LOCALITY");
        const canLoadMore = res.pagination?.hasNextPage ?? results.length >= LOCALITY_PAGE_SIZE;
        setPrefetchedLocalities(results);
        setPrefetchedHasMore(canLoadMore);
        setPrefetchedPage(2);
        setNoAreas(results.length === 0);
        onAreasLoadedRef.current?.(cleanCity, results.length > 0);

        if (!search.trim()) {
          setLocalities(results);
          setHasMore(canLoadMore);
          setPage(2);
        }
      } catch {
        if (!cancelled && reqId === activeReqRef.current) {
          failed();
          setPrefetchedLocalities([]);
          setPrefetchedHasMore(false);
          setPrefetchedPage(2);
          if (!search.trim()) setLocalities([]);
          setHasMore(false);
        }
      } finally {
        if (!cancelled && reqId === activeReqRef.current) {
          setLoading(false);
        }
      }
    };

    void fetchInitial();

    return () => {
      cancelled = true;
    };
  }, [cityName, selectedState, countryCode, failed]);

  // 2. Debounced search when user types in locality field
  useEffect(() => {
    if (!isOpen || !isCitySelected) return;

    const trimmed = search.trim();
    if (!trimmed) {
      setLocalities(prefetchedLocalities);
      setHasMore(prefetchedHasMore);
      setPage(prefetchedPage);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const reqId = ++activeReqRef.current;
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetchAwasioSuggestions(trimmed, {
          city: cityName.trim(),
          state: selectedState?.trim() || undefined,
          country: countryCode,
          types: ["LOCALITY"],
          page: 1,
          pageSize: LOCALITY_PAGE_SIZE,
          maxPerGroup: LOCALITY_PAGE_SIZE,
        });

        if (cancelled || reqId !== activeReqRef.current) return;

        const results = (res.data || []).filter((s) => s.type === "LOCALITY");
        const canLoadMore = res.pagination?.hasNextPage ?? results.length >= LOCALITY_PAGE_SIZE;
        setLocalities(results);
        setHasMore(canLoadMore);
        setPage(2);
      } catch {
        if (!cancelled && reqId === activeReqRef.current) {
          failed();
          setLocalities([]);
          setHasMore(false);
        }
      } finally {
        if (!cancelled && reqId === activeReqRef.current) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, isOpen, isCitySelected, cityName, selectedState, countryCode, prefetchedLocalities, prefetchedHasMore, prefetchedPage, failed]);

  // 3. Infinite scroll pagination for localities
  const loadMoreLocalities = async () => {
    if (loading || loadingMore || !hasMore || !isCitySelected) return;

    setLoadingMore(true);
    const trimmed = search.trim();
    const query = trimmed || cityName.trim();
    const currentPage = page;

    try {
      const res = await fetchAwasioSuggestions(query, {
        city: cityName.trim(),
        state: selectedState?.trim() || undefined,
          country: countryCode,
        types: ["LOCALITY"],
        page: currentPage,
        pageSize: LOCALITY_PAGE_SIZE,
        maxPerGroup: LOCALITY_PAGE_SIZE,
      });

      const nextResults = (res.data || []).filter((s) => s.type === "LOCALITY");
      const map = new Map<string, AwasioSuggestion>();
      for (const item of localities) map.set(item.id, item);
      for (const item of nextResults) map.set(item.id, item);

      const merged = Array.from(map.values());
      const canLoadMore = res.pagination?.hasNextPage ?? nextResults.length >= LOCALITY_PAGE_SIZE;

      setLocalities(merged);
      setPage(currentPage + 1);
      setHasMore(canLoadMore);

      if (!trimmed) {
        setPrefetchedLocalities(merged);
        setPrefetchedHasMore(canLoadMore);
        setPrefetchedPage(currentPage + 1);
      }
    } catch {
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  /** Set while there is typed text to keep if the person moves on without choosing. */
  const keepTypedRef = useRef<(() => void) | null>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        // Kept on the click that follows, before whatever was tapped reacts to it: changing the form already here
        // could move that button from under the finger, and Post must find the locality filled in.
        if (keepTypedRef.current) {
          picked();
          const keep = () => {
            window.removeEventListener("click", keep, true);
            clearTimeout(late);
            keepTypedRef.current?.();
          };
          const late = setTimeout(keep, 400);
          window.addEventListener("click", keep, true);
        }
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, picked]);

  const selectedList = multiple ? values : [];

  const handleSelectLocality = (s: AwasioSuggestion) => {
    const locName = s.location.locality || s.title;
    picked();

    if (multiple) {
      const exists = selectedList.some((l) => l.toLowerCase() === locName.toLowerCase());
      if (exists) {
        const next = selectedList.filter((l) => l.toLowerCase() !== locName.toLowerCase());
        onValuesChange?.(next);
        onChange({
          name: next[0] || "",
          pincode: undefined,
          lat: null,
          lng: null,
          isCustom: false,
        });
      } else {
        if (selectedList.length >= maxSelections) {
          toast.error(`You can select up to ${maxSelections} preferred localities.`);
          return;
        }
        const next = [...selectedList, locName];
        onValuesChange?.(next);
        onChange({
          name: next[0] || "",
          pincode: s.location.pincode ? String(s.location.pincode) : undefined,
          lat: s.location.lat ?? null,
          lng: s.location.lng ?? null,
          isCustom: false,
        });
      }
      setSearch("");
      return;
    }

    setIsOpen(false);
    setSearch("");
    if (value) forgetLocality(value);
    onChange({
      name: locName,
      pincode: s.location.pincode ? String(s.location.pincode) : undefined,
      lat: s.location.lat ?? null,
      lng: s.location.lng ?? null,
      isCustom: false,
      slug: s.id,
    });
  };

  const handleCustomLocality = (customName: string) => {
    const cleanName = customName.trim();
    if (!cleanName) return;
    // Typed in full and it is in the list: the listed one, with its pincode and map point.
    const listed = forListing && localities.find((l) => sameName(l.title, cleanName));
    if (listed && !(multiple && selectedList.some((l) => sameName(l, cleanName)))) return handleSelectLocality(listed);
    picked();
    if (forListing) requestLocality({ name: cleanName, cityName: cityName.trim(), stateName: selectedState?.trim() || undefined, countryCode }, value);

    if (multiple) {
      const exists = selectedList.some((l) => l.toLowerCase() === cleanName.toLowerCase());
      if (exists) {
        toast.error(`"${cleanName}" is already selected`);
        setSearch("");
        return;
      }
      if (selectedList.length >= maxSelections) {
        toast.error(`You can select up to ${maxSelections} preferred localities.`);
        return;
      }
      const next = [...selectedList, cleanName];
      onValuesChange?.(next);
      onChange({
        name: next[0] || "",
        isCustom: true,
      });
      setSearch("");
      return;
    }

    setIsOpen(false);
    setSearch("");
    onChange({
      name: cleanName,
      isCustom: true,
    });
  };

  const typed = search.trim();
  // The list is always filled with something; when none of it is like the typed name, say so and offer the name first.
  const nothingLike = forListing && Boolean(typed) && !loading && !localities.some((l) => looksLike(typed, l.title));
  // Several areas: only while none is chosen, so a half-typed search is never added to the ones they picked.
  const canKeepTyped = forListing && (multiple ? selectedList.length === 0 : !value) && typed.length >= 3 && /\p{L}/u.test(typed);
  useEffect(() => {
    keepTypedRef.current = canKeepTyped ? () => handleCustomLocality(typed) : null;
  });

  const dynamicPlaceholder = !isCitySelected
    ? "Select City first"
    : placeholder || `Select Locality in ${cityName}`;

  return (
    <div className="min-w-0">
      <div className="relative" ref={containerRef}>
      {/* Trigger Bar */}
      <div
        onClick={() => {
          if (!isCitySelected) {
            noCity();
            return;
          }
          if (multiple && selectedList.length >= maxSelections) {
            toast.error(`Maximum ${maxSelections} preferred localities already selected. Remove one to add another.`);
            return;
          }
          setIsOpen(true);
          inputRef.current?.focus();
        }}
        className={`flex h-11 items-center gap-1.5 overflow-hidden rounded-xl border bg-white px-2.5 transition-colors dark:bg-slate-800 ${
          !isCitySelected
            ? "cursor-not-allowed opacity-60 border-slate-200 dark:border-slate-800"
            : hasError
            ? "border-rose-500 bg-rose-50/60 ring-2 ring-rose-500/20 dark:bg-rose-950/20"
            : isOpen
            ? "border-rose-500 ring-2 ring-rose-500/20 dark:border-rose-400"
            : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
        }`}
      >
        <MapPin
          className={`ml-0.5 h-4 w-4 shrink-0 transition-colors ${
            value || selectedList.length > 0 ? "text-rose-500" : "text-slate-400"
          }`}
        />

        {!multiple && value && !isOpen ? (
          <div className="flex min-w-0 flex-1 items-center justify-between gap-1">
            <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100" title={value}>
              {value}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                forgetLocality(value);
                onChange({ name: "", pincode: undefined, lat: null, lng: null });
                setSearch("");
              }}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              aria-label="Clear locality"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <input
            ref={inputRef}
            type="text"
            disabled={!isCitySelected || (multiple && selectedList.length >= maxSelections)}
            value={multiple ? search : (isOpen ? search : "")}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => {
              if (isCitySelected && (!multiple || selectedList.length < maxSelections)) setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && search.trim()) {
                e.preventDefault();
                handleCustomLocality(search);
              } else if (e.key === "Tab" && forListing && isOpen) {
                if (keepTypedRef.current) picked();
                setIsOpen(false);
                keepTypedRef.current?.();
              }
            }}
            placeholder={
              multiple
                ? selectedList.length >= maxSelections
                  ? "Maximum 5 localities selected"
                  : selectedList.length > 0
                  ? "Search or type to add another preferred locality (Press Enter)…"
                  : placeholder || `Select up to ${maxSelections} preferred localities in ${cityName}`
                : value || dynamicPlaceholder
            }
            className="min-w-0 flex-1 bg-transparent px-1.5 py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500 disabled:pointer-events-none"
          />
        )}

        {multiple && selectedList.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onValuesChange?.([]);
              onChange({ name: "", pincode: undefined, lat: null, lng: null });
              setSearch("");
            }}
            className="rounded-full px-2 py-0.5 text-[11px] font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            Clear
          </button>
        )}

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-rose-500" : ""
          }`}
        />
      </div>

      {/* Dropdown Panel */}
      {isOpen && isCitySelected && (
        <div
          // Width and side are set on open from the field's position (works in any layout); the classes
          // are the pre-measure fallback. `menuAlignEnd` only picks that fallback side.
          className={`absolute top-[calc(100%+6px)] z-50 ${
            menuAlignEnd ? "right-0 min-w-full" : "left-0 right-0"
          } max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl transition-all dark:border-slate-700 dark:bg-slate-900`}
          ref={(el) => placeDropdown(el, containerRef.current)}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight <= 48) {
              void loadMoreLocalities();
            }
          }}
        >
          {loading && localities.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
              <span>Searching localities in {cityName}…</span>
            </div>
          )}

          {!loading && localities.length === 0 && (
            <div className="px-4 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              <p>
                {forListing && noAreas
                  ? `We have no area names for ${cityName} yet.${typed ? "" : " Type yours to use it."}`
                  : `No matching locality found in ${cityName}`}
              </p>
              {search.trim() && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleCustomLocality(search)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Use &quot;{search.trim()}&quot; as custom locality</span>
                </button>
              )}
            </div>
          )}

          {nothingLike && localities.length > 0 && (
            <>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleCustomLocality(search)}
                className="flex min-h-12 w-full items-center gap-2.5 bg-rose-50 px-3 py-2 text-left hover:bg-rose-100 dark:bg-rose-950/40"
              >
                <Plus className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold text-rose-700 dark:text-rose-300">Use &quot;{typed}&quot;</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Not in our list yet. You can still use it.</span>
                </span>
              </button>
              <p className="px-3 pb-1 pt-2.5 text-xs font-medium text-slate-400">Or pick another name in {cityName}</p>
            </>
          )}

          {/* Render locality items */}
          {localities
            .filter((sg, i, arr) => arr.findIndex((x) => x.id === sg.id) === i)
            .map((sg, idx) => {
            const title = sg.title;
            const subtitle = sg.subtitle || `${cityName} (${sg.location.pincode || ""})`;
            const isSelected = multiple
              ? selectedList.some((l) => l.toLowerCase() === title.toLowerCase())
              : value.toLowerCase() === title.toLowerCase();

            return (
              <button
                key={`${sg.id}-${idx}`}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelectLocality(sg)}
                className={`group flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? "bg-rose-50/80 text-rose-900 dark:bg-rose-950/40 dark:text-rose-300 font-medium"
                    : "hover:bg-slate-50 text-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <MapPin
                    className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                      isSelected
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-400 group-hover:text-rose-500 dark:text-slate-500"
                    }`}
                  />
                  <div className="min-w-0">
                    {/* Two lines before cutting: locality names are long ("Sector 45, Golf Course Ext Road"). */}
                    <span className="line-clamp-2 break-words text-sm font-medium leading-snug" title={title}>
                      {title}
                    </span>
                    <span className="block truncate text-xs text-slate-400 dark:text-slate-500">
                      {subtitle}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isSelected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white dark:bg-rose-500 shadow-2xs">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
                      {sg.badge || "Locality"}
                    </span>
                    {sg.metrics?.formattedPriceSqft && (
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        {sg.metrics.formattedPriceSqft}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {/* Custom Locality Action at bottom */}
          {search.trim() && localities.length > 0 && !nothingLike && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleCustomLocality(search)}
              className={`flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/40 ${
                forListing ? "sticky -bottom-1 min-h-11 bg-white dark:bg-slate-900" : ""
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Enter &quot;{search.trim()}&quot; as Custom Locality</span>
            </button>
          )}

          {loadingMore && (
            <div className="flex items-center justify-center gap-1.5 border-t border-slate-100 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <Loader2 className="h-3 w-3 animate-spin text-rose-500" />
              <span>Loading more localities…</span>
            </div>
          )}
        </div>
      )}
      </div>

      {/* Picked localities, below the box: one row that scrolls sideways. */}
      {multiple && selectedList.length > 0 && (
        <div className="-mx-0.5 mt-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto overscroll-x-contain px-0.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {selectedList.map((loc, idx) => (
            <span
              key={loc}
              className="inline-flex max-w-[15rem] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-semibold border border-emerald-200 dark:border-emerald-900/50 shadow-2xs transition-all animate-in fade-in"
            >
              <span className="min-w-0 truncate">{loc}</span>
              {idx === 0 && (
                <span className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-emerald-200/80 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-200">
                  Primary
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  forgetLocality(loc);
                  const next = selectedList.filter((x) => x !== loc);
                  onValuesChange?.(next);
                  onChange({ name: next[0] || "", isCustom: false });
                }}
                className="hover:text-emerald-950 dark:hover:text-emerald-100 p-0.5 rounded-full hover:bg-emerald-200/60 dark:hover:bg-emerald-900/60 transition-colors"
                aria-label={`Remove ${loc}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-500 dark:text-slate-400 pl-1">
            ({selectedList.length}/{maxSelections} selected)
          </span>
        </div>
      )}

    </div>
  );
}
