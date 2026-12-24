import { countryForCurrency, getCountryProfile } from "@/config/countries";

/**
 * Property words as a country says them ("3 Bed" / "Warehouse" outside India, "3 BHK" / "Godown" in India),
 * from the country registry's `listing` wording. Only shown text changes: filter values, URLs and stored
 * data keep the Indian words, so searches and indexed pages are unaffected. India has no overrides.
 */
const text = (countryCode?: string | null) => getCountryProfile(countryCode || undefined).listing.text;

/** "BHK" in India, "Bed" elsewhere. */
export const bedUnit = (countryCode?: string | null) => text(countryCode)["term.bedroomUnit"] ?? "BHK";

/** "3 BHK" / "3 Bed"; "6+ BHK" / "6+ Bed". */
export const bedLabel = (bedrooms: number | string, countryCode?: string | null, plus = false) =>
  `${bedrooms}${plus ? "+" : ""} ${bedUnit(countryCode)}`;

/**
 * A shown word or label as the country says it: an exact match first ("Godown" -> "Warehouse",
 * "1 RK" -> "Studio"), then "BHK" inside longer text ("2.5 BHK" -> "2.5 Bed").
 */
export function displayWord<T extends string | null | undefined>(label: T, countryCode?: string | null): T {
  if (!label) return label;
  const t = text(countryCode);
  const exact = t[`label=${label}`];
  if (exact) return exact as T;
  const unit = t["term.bedroomUnit"];
  return (unit ? label.replace(/\bBHK\b/g, unit) : label) as T;
}

/** The listing's country from its currency (search items carry currencyCode). */
export const countryOfCurrency = (currencyCode?: string | null) => countryForCurrency(currencyCode).code;
