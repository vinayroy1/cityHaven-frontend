import { COUNTRY_LIST, DEFAULT_COUNTRY } from "@/config/countries";
// Where a city / locality listing page (/list-pandit-services/pune/kharadi) puts its listing form: the form
// starts with this place filled in, and the owner can still change it.
export type ListingPlacePrefill = {
  city: string;
  state: string;
  country: string;
  locality?: string;
  pincode?: string;
  lat?: number;
  lng?: number;
};

/** Country code from a listing page's country name ("India", "UAE", "United States"); India when unknown. */
export function countryCodeFromName(name?: string | null): string {
  const v = (name || "").trim().toLowerCase();
  if (v === "uae") return "AE";
  return COUNTRY_LIST.find((c) => c.name.toLowerCase() === v || c.code.toLowerCase() === v)?.code ?? DEFAULT_COUNTRY;
}
export const prefillCountryCode = (p: ListingPlacePrefill) => countryCodeFromName(p.country);
