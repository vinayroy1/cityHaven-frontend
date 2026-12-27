import { isDefaultCountry } from "@/config/countries";
import { formatNumber, moneyCountry } from "@/lib/money";

/** Projects can sell homes, plots or both. A plot is a configuration whose type says so ("Residential Plot"). */
export type ProjectKind = "HOMES" | "PLOTS" | "BOTH";
export type PlotUnit = "sqyd" | "sqft" | "sqm";

export const PLOT_TYPES = ["Residential Plot", "Commercial Plot", "Industrial Plot", "Farm Plot"];

export const PLOT_UNITS: { value: PlotUnit; label: string; sqft: number }[] = [
  { value: "sqyd", label: "sq.yd", sqft: 9 },
  { value: "sqft", label: "sq.ft", sqft: 1 },
  { value: "sqm", label: "sq.m", sqft: 10.7639 },
];

/** "3 BHK on 200 yd plot" is still a home. */
export const isPlotType = (type?: string | null): boolean => /\bplots?\b/i.test(type ?? "") && !/\d\s*(bhk|rk|bed)/i.test(type ?? "");

export function projectKind(configurations?: { bhkType?: string | null }[] | null): ProjectKind {
  const list = configurations ?? [];
  const plots = list.filter((c) => isPlotType(c.bhkType)).length;
  if (!plots) return "HOMES";
  return plots === list.length ? "PLOTS" : "BOTH";
}

/** Areas are saved in sq.ft whatever unit they were typed in. */
export const plotAreaToSqft = (area: number, unit: PlotUnit): number => Math.round(area * (PLOT_UNITS.find((u) => u.value === unit)?.sqft ?? 1));

/** Unit plots are usually sold in: the yard in the home market, sq.ft elsewhere. */
export const defaultPlotUnit = (countryCode?: string | null): PlotUnit => (isDefaultCountry(countryCode) ? "sqyd" : "sqft");

/** "1,800 sq.ft (200 sq.yd)" where plots are sold by the yard; "1,800 sq.ft" elsewhere. */
export function plotAreaText(sqft: number, countryCode?: string | null): string {
  const ft = `${formatNumber(sqft, countryCode)} sq.ft`;
  if (defaultPlotUnit(countryCode) !== "sqyd") return ft;
  return `${ft} (${(sqft / 9).toLocaleString(moneyCountry(countryCode).locale, { maximumFractionDigits: 1 })} sq.yd)`;
}
