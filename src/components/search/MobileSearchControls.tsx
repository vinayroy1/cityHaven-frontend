"use client";

// Mobile results header: City ▾ · Locality ▾ · Filters, each its own small bottom sheet.
// Every pick applies straight away (no Search button); cities and localities come only
// from our own lists, so each search maps to a real listing page.

import React from "react";
import { Check, ChevronDown, MapPin, Navigation, SlidersHorizontal, X } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/components/ui/utils";
import { useCountry } from "@/lib/country/countryStore";
import { useGetCitiesQuery, useGetCityLocalitiesQuery, type CityLocality } from "@/features/locations/api";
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

function CitySheet({ open, onClose, selected, onPick }: { open: boolean; onClose: () => void; selected?: string; onPick: (c: CityItem) => void }) {
  const popular = usePopularCities();
  const cities = React.useMemo(() => {
    const list = dedupeCities(popular.map(canonicalizeCity));
    // Keep the current city on the list even when it isn't a popular one.
    if (selected && !list.some((c) => c.name.toLowerCase() === selected.toLowerCase())) {
      list.unshift({ id: 0, name: selected, slug: selected.toLowerCase().replace(/[^a-z0-9]+/g, "-") });
    }
    return list;
  }, [popular, selected]);

  return (
    <Sheet open={open} onClose={onClose} title="Choose city" subtitle="Areas and results update for the city you pick">
      <div role="listbox" aria-label="Cities" className="py-1">
        {cities.map((c) => (
          <Row key={`${c.id}-${c.name}`} selected={c.name.toLowerCase() === (selected ?? "").toLowerCase()} onClick={() => onPick(c)} sub={c.state}>
            {c.name}
          </Row>
        ))}
      </div>
    </Sheet>
  );
}

// --- locality ------------------------------------------------------

function useCityId(cityName: string): number | undefined {
  const country = useCountry();
  const popular = usePopularCities();
  const fromPopular = popular.find((c) => c.id > 0 && c.name.toLowerCase() === cityName.toLowerCase())?.id;
  const { data } = useGetCitiesQuery({ search: cityName, limit: 10, country: country.code }, { skip: Boolean(fromPopular) });
  if (fromPopular) return fromPopular;
  const exact = data?.find((c) => canonicalizeCity(c).name.toLowerCase() === cityName.toLowerCase() || c.name.toLowerCase() === cityName.toLowerCase());
  return exact?.id;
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
  const cityId = useCityId(cityName);
  const { data: localities, isLoading } = useGetCityLocalitiesQuery(cityId ?? 0, { skip: !open || !cityId });
  // null = untouched since opening: show the applied areas.
  const [draft, setDraft] = React.useState<string[] | null>(null);
  const picked = draft ?? selected.map((l) => l.label);
  const setPicked = (next: string[] | ((cur: string[]) => string[])) => setDraft(typeof next === "function" ? next(picked) : next);
  const listRef = React.useRef<HTMLDivElement>(null);
  const close = () => {
    setDraft(null);
    onClose();
  };

  const groups = React.useMemo(() => {
    const map = new Map<string, CityLocality[]>();
    for (const l of localities ?? []) {
      const ch = l.name[0]?.toUpperCase() ?? "#";
      const key = /[A-Z]/.test(ch) ? ch : "#";
      map.set(key, [...(map.get(key) ?? []), l]);
    }
    return Array.from(map.entries());
  }, [localities]);

  const toggle = (name: string) =>
    setPicked((cur) =>
      cur.includes(name) ? cur.filter((n) => n !== name) : cur.length >= MAX_LOCALITIES ? [...cur.slice(1), name] : [...cur, name],
    );

  const jump = (letter: string) =>
    listRef.current?.querySelector(`[data-letter="${letter}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });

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
              onApply(picked.map((label) => ({ label, city: cityName })));
            }}
          >
            {picked.length ? `Show ${picked.length === 1 ? picked[0] : `${picked.length} areas`}` : `Show all of ${cityName}`}
          </button>
        </div>
      }
    >
      {picked.length > 0 && (
        <div className="sticky top-0 z-10 flex flex-wrap gap-2 border-b border-slate-100 bg-white/95 px-5 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          {picked.map((name) => (
            <Chip key={name} size="sm" selected showCheck={false} onClick={() => toggle(name)}>
              {name}
              <X className="h-3.5 w-3.5" />
            </Chip>
          ))}
        </div>
      )}

      {isLoading || (!localities && open) ? (
        <div className="space-y-2 px-5 py-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : !localities?.length ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">No areas listed for {cityName} yet.</p>
      ) : (
        <div className="relative flex">
          <div ref={listRef} role="listbox" aria-multiselectable="true" aria-label={`Areas in ${cityName}`} className="min-w-0 flex-1 pb-2">
            <Row selected={picked.length === 0} onClick={() => setPicked([])}>
              All of {cityName}
            </Row>
            {groups.map(([letter, items]) => (
              <div key={letter} data-letter={letter} className="scroll-mt-14">
                <div className="sticky top-0 bg-slate-50 px-5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:bg-slate-950 dark:text-slate-500">
                  {letter}
                </div>
                {items.map((l) => (
                  <Row key={l.id} selected={picked.includes(l.name)} onClick={() => toggle(l.name)}>
                    {l.name}
                  </Row>
                ))}
              </div>
            ))}
          </div>
          {groups.length > 6 && (
            <nav aria-label="Jump to letter" className="sticky top-0 flex h-fit max-h-[60vh] flex-col items-center py-2 pr-1.5">
              {groups.map(([letter]) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => jump(letter)}
                  className="w-5 py-[1px] text-[10px] font-bold text-rose-600 dark:text-rose-400"
                >
                  {letter}
                </button>
              ))}
            </nav>
          )}
        </div>
      )}
    </Sheet>
  );
}
