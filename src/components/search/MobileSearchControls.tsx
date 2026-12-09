"use client";

// Mobile results header: City ▾ · Locality ▾ · Filters, each its own small bottom sheet.
// Every pick applies straight away (no Search button); cities and localities come only
// from our own lists, so each search maps to a real listing page.

import React from "react";
import { Check, ChevronDown, MapPin, Navigation, Search, SlidersHorizontal, X } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/components/ui/utils";
import { useCountry } from "@/lib/country/countryStore";
import { fetchAwasioSuggestions, type AwasioSuggestion } from "@/lib/awasioSuggestions";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { canonicalizeCity, dedupeCities, usePopularCities, type CityItem } from "./CitySelectorDropdown";
import { countActiveFilters, type LocalityTag, type SearchState } from "./searchQuery";
import { Chip } from "./Chip";
import { primaryButton } from "./theme";

const MAX_LOCALITIES = 2;

const pill =
  "inline-flex h-10 min-w-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition active:scale-[0.98]";
const pillIdle = "border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
const pillActive = "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300";

type Props = {
  state: SearchState;
  onChange: (next: SearchState) => void;
  onOpenFilters: () => void;
};

export function MobileSearchControls({ state, onChange, onOpenFilters }: Props) {
  const [sheet, setSheet] = React.useState<"city" | "locality" | null>(null);
  const filterCount = countActiveFilters(state);
  const localityLabel =
    state.localities.length === 0
      ? "All areas"
      : state.localities.length === 1
        ? state.localities[0].label
        : `${state.localities[0].label} +${state.localities.length - 1}`;

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSheet("city")}
          aria-label={`City: ${state.cityName || "choose city"}`}
          className={cn(pill, pillIdle, "max-w-[38%] shrink-0")}
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span className="truncate">{state.cityName || "City"}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </button>

        <button
          type="button"
          onClick={() => (state.cityName ? setSheet("locality") : setSheet("city"))}
          aria-label={`Area: ${localityLabel}`}
          className={cn(pill, state.localities.length ? pillActive : pillIdle, "flex-1")}
        >
          <Navigation className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1 truncate text-left">{localityLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </button>

        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={filterCount ? `Filters, ${filterCount} applied` : "Filters"}
          className={cn(pill, filterCount ? pillActive : pillIdle, "shrink-0 px-3")}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {filterCount > 0 ? (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
              {filterCount}
            </span>
          ) : (
            <span>Filters</span>
          )}
        </button>
      </div>

      <CitySheet
        open={sheet === "city"}
        onClose={() => setSheet(null)}
        selected={state.cityName}
        onPick={(city) => {
          setSheet(null);
          if (city.name !== state.cityName) onChange({ ...state, cityName: city.name, localities: [] });
        }}
      />

      {state.cityName && (
        <LocalitySheet
          open={sheet === "locality"}
          onClose={() => setSheet(null)}
          cityName={state.cityName}
          selected={state.localities}
          onApply={(localities) => {
            setSheet(null);
            onChange({ ...state, localities });
          }}
        />
      )}
    </>
  );
}

// --- shared sheet shell --------------------------------------------

function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className="max-h-[85vh] rounded-t-3xl border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 [&>div:first-child]:mt-3 [&>div:first-child]:h-1.5 [&>div:first-child]:w-12 [&>div:first-child]:bg-slate-300 dark:[&>div:first-child]:bg-slate-700">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 pb-3 pt-3 dark:border-slate-800">
          <div className="min-w-0">
            <DrawerTitle className="text-base font-bold text-slate-900 dark:text-white">{title}</DrawerTitle>
            <DrawerDescription className={subtitle ? "mt-0.5 text-xs text-slate-500 dark:text-slate-400" : "sr-only"}>
              {subtitle || title}
            </DrawerDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1.5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-slate-100 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 dark:border-slate-800">
            {footer}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}

function Row({ selected, onClick, children, sub }: { selected: boolean; onClick: () => void; children: React.ReactNode; sub?: string }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 px-5 py-3 text-left transition active:bg-slate-50 dark:active:bg-slate-800",
        selected && "bg-rose-50/60 dark:bg-rose-500/10",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm font-medium", selected ? "text-rose-700 dark:text-rose-300" : "text-slate-800 dark:text-slate-100")}>
          {children}
        </span>
        {sub && <span className="block truncate text-xs text-slate-400 dark:text-slate-500">{sub}</span>}
      </span>
      <span
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition",
          selected ? "border-rose-600 bg-rose-600 text-white" : "border-slate-300 dark:border-slate-600",
        )}
      >
        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
    </button>
  );
}

// --- city ----------------------------------------------------------

const CITY_PAGE_SIZE = 12;
type CityPage = { items: CityItem[]; hasMore: boolean; next: number };
const cityPageCache = new Map<string, CityPage>();

/** Typing: the search-suggestion API, paged like the Area sheet. Empty box: every city A–Z from the cities API (offset paging). */
async function fetchCityPage(country: string, query: string, pageNo: number): Promise<{ items: CityItem[]; hasMore: boolean }> {
  if (query) {
    const res = await fetchAwasioSuggestions(query, { types: ["CITY"], page: pageNo, pageSize: CITY_PAGE_SIZE, maxPerGroup: CITY_PAGE_SIZE });
    const items = (res.data ?? [])
      .filter((x) => x.type === "CITY")
      .map((x) => ({
        id: Number(String(x.id).match(/(\d+)$/)?.[1] ?? 0),
        name: x.location.city || x.title,
        slug: (x.location.city || x.title).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        state: x.location.state || undefined,
      }));
    return { items, hasMore: res.pagination?.hasNextPage ?? items.length >= CITY_PAGE_SIZE };
  }
  const params = new URLSearchParams({ limit: String(CITY_PAGE_SIZE), offset: String((pageNo - 1) * CITY_PAGE_SIZE), country });
  const res = await fetch(`${API_ENDPOINTS.locations.cities}?${params}`);
  if (!res.ok) throw new Error(String(res.status));
  const items = ((await res.json()).data ?? []) as CityItem[];
  return { items, hasMore: items.length >= CITY_PAGE_SIZE };
}

function usePagedCities(country: string, query: string, open: boolean) {
  const key = `${country}:${query.toLowerCase()}`;
  const [, setVersion] = React.useState(0);
  const [failedKey, setFailedKey] = React.useState<string | null>(null);
  const page = cityPageCache.get(key) ?? null;

  React.useEffect(() => {
    if (!open || cityPageCache.has(key)) return;
    let cancelled = false;
    fetchCityPage(country, query, 1)
      .then(({ items, hasMore }) => {
        cityPageCache.set(key, { items: dedupeCities(items.map(canonicalizeCity)), hasMore, next: 2 });
        if (!cancelled) {
          setFailedKey(null);
          setVersion((v) => v + 1);
        }
      })
      .catch(() => !cancelled && setFailedKey(key));
    return () => {
      cancelled = true;
    };
  }, [open, key, country, query]);

  const busy = React.useRef(false);
  const loadMore = React.useCallback(async () => {
    const cur = cityPageCache.get(key);
    if (!cur?.hasMore || busy.current) return;
    busy.current = true;
    try {
      const { items, hasMore } = await fetchCityPage(country, query, cur.next);
      const merged = dedupeCities([...cur.items, ...items.map(canonicalizeCity)]);
      // Stop when a page adds nothing new (e.g. an API that ignores the offset).
      cityPageCache.set(key, { items: merged, hasMore: hasMore && merged.length > cur.items.length, next: cur.next + 1 });
      setVersion((v) => v + 1);
    } catch {
      cityPageCache.set(key, { ...cur, hasMore: false });
      setVersion((v) => v + 1);
    } finally {
      busy.current = false;
    }
  }, [key, country, query]);

  const error = failedKey === key;
  return { items: page?.items ?? [], hasMore: page?.hasMore ?? false, loading: !page && !error, error, loadMore };
}

function CitySheet({ open, onClose, selected, onPick }: { open: boolean; onClose: () => void; selected?: string; onPick: (c: CityItem) => void }) {
  const country = useCountry();
  const popular = usePopularCities();
  const [search, setSearch] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 150);
    return () => clearTimeout(t);
  }, [search]);
  const close = () => {
    setSearch("");
    onClose();
  };
  const pick = (c: CityItem) => {
    setSearch("");
    onPick(c);
  };

  const searching = debounced.length > 0;
  const { items, hasMore, loading, error, loadMore } = usePagedCities(country.code, debounced, open);

  const popularList = React.useMemo(() => {
    const list = dedupeCities(popular.map(canonicalizeCity));
    // Keep the current city on the list even when it isn't a popular one.
    if (selected && !list.some((c) => c.name.toLowerCase() === selected.toLowerCase())) {
      list.unshift({ id: 0, name: selected, slug: selected.toLowerCase().replace(/[^a-z0-9]+/g, "-") });
    }
    return list;
  }, [popular, selected]);
  // "All cities" below the popular ones, without repeating them.
  const others = React.useMemo(() => {
    if (searching) return items;
    const seen = new Set(popularList.map((c) => c.name.toLowerCase()));
    return items.filter((c) => !seen.has(c.name.toLowerCase()));
  }, [items, popularList, searching]);

  const isSelected = (c: CityItem) => c.name.toLowerCase() === (selected ?? "").toLowerCase();
  const heading = "px-5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400";

  return (
    <Sheet open={open} onClose={close} title="Choose city" subtitle="Areas and results update for the city you pick">
      <div className="sticky top-0 z-10 border-b border-slate-100 bg-white px-5 pb-3 pt-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search any city"
            aria-label="Search city"
            autoComplete="off"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-rose-300 focus:bg-white focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-rose-500/20"
          />
        </div>
      </div>
      <div role="listbox" aria-label="Cities" className="pb-1">
        {!searching && (
          <>
            <p className={heading}>Popular cities</p>
            {popularList.map((c) => (
              <Row key={`p-${c.id}-${c.name}`} selected={isSelected(c)} onClick={() => pick(c)} sub={c.state}>
                {c.name}
              </Row>
            ))}
            {others.length > 0 && <p className={heading}>All cities</p>}
          </>
        )}
        {others.map((c) => (
          <Row key={`${c.id}-${c.name}`} selected={isSelected(c)} onClick={() => pick(c)} sub={c.state}>
            {c.name}
          </Row>
        ))}
        {loading && <p className="px-5 py-6 text-center text-sm text-slate-500 dark:text-slate-400">{searching ? "Searching…" : "Loading cities…"}</p>}
        {error && <p className="px-5 py-6 text-center text-sm text-rose-600 dark:text-rose-400">Couldn&rsquo;t load cities. Please try again.</p>}
        {searching && !loading && !error && items.length === 0 && (
          <p className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">No city found for &ldquo;{debounced}&rdquo;.</p>
        )}
        {hasMore && <LoadMoreSentinel key={items.length} onVisible={loadMore} label="Loading more cities…" />}
      </div>
    </Sheet>
  );
}

// --- locality ------------------------------------------------------

const AREA_PAGE_SIZE = 30;
type AreaOption = { id: string; label: string; sub?: string };
type AreaPage = { items: AreaOption[]; hasMore: boolean; nextPage: number };
// Same source and caching as the desktop locality box (LocationSearchInput): the search-suggestion API.
const areaCache = new Map<string, AreaPage>();

function toAreaOptions(data: AwasioSuggestion[] | undefined): AreaOption[] {
  return (data ?? [])
    .filter((x) => x.type === "LOCALITY")
    .map((x) => ({
      id: x.id,
      label: x.location.locality || x.title || "",
      sub: x.subtitle,
    }))
    .filter((x) => x.label);
}

function useAreaSuggestions(cityName: string, text: string, open: boolean) {
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(text.trim()), 150);
    return () => clearTimeout(t);
  }, [text]);
  // Under 2 letters: the city's areas (as the desktop box shows on focus). Otherwise: search within the city.
  const query = debounced.length >= 2 ? debounced : cityName;
  const key = `${cityName.toLowerCase()}:${debounced.length >= 2 ? debounced.toLowerCase() : ""}`;
  // Results live in the module cache; bumping `version` re-renders after a fetch lands.
  const [, setVersion] = React.useState(0);
  const [failedKey, setFailedKey] = React.useState<string | null>(null);
  const page = areaCache.get(key) ?? null;

  React.useEffect(() => {
    if (!open || !cityName || areaCache.has(key)) return;
    let cancelled = false;
    fetchAwasioSuggestions(query, {
      city: cityName,
      types: ["LOCALITY"],
      page: 1,
      pageSize: AREA_PAGE_SIZE,
      maxPerGroup: AREA_PAGE_SIZE,
    })
      .then((res) => {
        const items = toAreaOptions(res.data);
        areaCache.set(key, {
          items,
          hasMore:
            res.pagination?.hasNextPage ?? items.length >= AREA_PAGE_SIZE,
          nextPage: 2,
        });
        if (!cancelled) {
          setFailedKey(null);
          setVersion((v) => v + 1);
        }
      })
      .catch(() => !cancelled && setFailedKey(key));
    return () => {
      cancelled = true;
    };
  }, [open, cityName, key, query]);

  const loadingMoreRef = React.useRef(false);
  const loadMore = React.useCallback(async () => {
    const cur = areaCache.get(key);
    if (!cur?.hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    try {
      const res = await fetchAwasioSuggestions(query, {
        city: cityName,
        types: ["LOCALITY"],
        page: cur.nextPage,
        pageSize: AREA_PAGE_SIZE,
        maxPerGroup: AREA_PAGE_SIZE,
      });
      const merged = new Map(cur.items.map((i) => [i.id, i]));
      for (const i of toAreaOptions(res.data)) merged.set(i.id, i);
      const next = {
        items: Array.from(merged.values()),
        hasMore:
          res.pagination?.hasNextPage ??
          (res.data ?? []).length >= AREA_PAGE_SIZE,
        nextPage: cur.nextPage + 1,
      };
      areaCache.set(key, next);
      setVersion((v) => v + 1);
    } catch {
      areaCache.set(key, { ...cur, hasMore: false });
    } finally {
      loadingMoreRef.current = false;
    }
  }, [key, query, cityName]);

  const error = failedKey === key;
  return {
    items: page?.items ?? [],
    hasMore: page?.hasMore ?? false,
    loading: !page && !error,
    error,
    searching: debounced.length >= 2,
    loadMore,
  };
}

function LocalitySheet({
  open,
  onClose,
  cityName,
  selected,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  cityName: string;
  selected: LocalityTag[];
  onApply: (next: LocalityTag[]) => void;
}) {
  const [search, setSearch] = React.useState("");
  const { items, hasMore, loading, error, searching, loadMore } =
    useAreaSuggestions(cityName, search, open);
  // null = untouched since opening: show the applied areas.
  const [draft, setDraft] = React.useState<string[] | null>(null);
  const picked = draft ?? selected.map((l) => l.label);
  const setPicked = (next: string[] | ((cur: string[]) => string[])) =>
    setDraft(typeof next === "function" ? next(picked) : next);
  const close = () => {
    setDraft(null);
    setSearch("");
    onClose();
  };

  const toggle = (name: string) =>
    setPicked((cur) =>
      cur.includes(name)
        ? cur.filter((n) => n !== name)
        : cur.length >= MAX_LOCALITIES
          ? [...cur.slice(1), name]
          : [...cur, name],
    );

  return (
    <Sheet
      open={open}
      onClose={close}
      title={`Areas in ${cityName}`}
      subtitle={`Pick up to ${MAX_LOCALITIES}`}
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPicked([])}
            disabled={!picked.length}
            className="text-[13px] font-semibold text-slate-500 disabled:opacity-40 dark:text-slate-400"
          >
            Clear
          </button>
          <button
            type="button"
            className={cn(primaryButton, "flex-1 rounded-xl py-3")}
            onClick={() => {
              setDraft(null);
              setSearch("");
              onApply(picked.map((label) => ({ label, city: cityName })));
            }}
          >
            {picked.length
              ? `Show ${picked.length === 1 ? picked[0] : `${picked.length} areas`}`
              : `Show all of ${cityName}`}
          </button>
        </div>
      }
    >
      <div className="sticky top-0 z-20 border-b border-slate-100 bg-white px-5 pb-3 pt-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search areas in ${cityName}`}
            aria-label={`Search areas in ${cityName}`}
            autoComplete="off"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-rose-300 focus:bg-white focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-rose-500/20"
          />
        </div>
        {picked.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {picked.map((name) => (
              <Chip
                key={name}
                size="sm"
                selected
                showCheck={false}
                onClick={() => toggle(name)}
              >
                {name}
                <X className="h-3.5 w-3.5" />
              </Chip>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 px-5 py-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : error ? (
        <p className="px-5 py-10 text-center text-sm text-rose-600 dark:text-rose-400">
          Couldn&rsquo;t load areas. Please try again.
        </p>
      ) : !items.length ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {searching ? (
            <>
              No area matching &ldquo;{search.trim()}&rdquo; in {cityName}.
            </>
          ) : (
            <>No areas listed for {cityName} yet.</>
          )}
        </p>
      ) : (
        <div
          role="listbox"
          aria-multiselectable="true"
          aria-label={`Areas in ${cityName}`}
          className="pb-2"
        >
          {!searching && (
            <Row selected={picked.length === 0} onClick={() => setPicked([])}>
              All of {cityName}
            </Row>
          )}
          {items.map((l) => (
            <Row
              key={l.id}
              selected={picked.includes(l.label)}
              onClick={() => toggle(l.label)}
              sub={l.sub}
            >
              {l.label}
            </Row>
          ))}
          {hasMore && <LoadMoreSentinel key={items.length} onVisible={loadMore} />}
        </div>
      )}
    </Sheet>
  );
}

/**
 * Loads the next page when it scrolls into view (the desktop box loads more near the bottom of its list too).
 * Callers key it by the item count: remounting after each page re-checks visibility, so a short page that
 * leaves the marker on screen still loads the next one.
 */
function LoadMoreSentinel({ onVisible, label = "Loading more areas…" }: { onVisible: () => void; label?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries[0]?.isIntersecting && onVisible(),
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [onVisible]);
  return (
    <div ref={ref} className="px-5 py-3 text-center text-xs text-slate-400">
      {label}
    </div>
  );
}
