import { getCountry, getCountryProfile } from "@/config/countries";
import { displayWord } from "@/lib/countryWords";

/**
 * New-project words per country. RERA is an Indian law: only countries with it (registry `legal.rera`) say
 * "RERA approved / verified". Elsewhere a project's number is shown as the "Registration no." it was listed
 * with, never as something Awasio checked. Projects with no country are Indian.
 */
export const projectHasRera = (countryCode?: string | null) => getCountry(countryCode || "IN").hasRera;

/** "3 BHK" in India, "3 Bed" elsewhere. Shown text only: filters and saved data keep "3 BHK". */
export const homeType = (bhkType: string, countryCode?: string | null) => displayWord(bhkType, countryCode || "IN");

/** "Carpet Area" is an Indian legal term. */
export const indoorAreaLabel = (countryCode?: string | null) => (projectHasRera(countryCode) ? "Carpet Area" : "Indoor Area");

/** ", pincode 560066" / ", postcode 2000"; empty when there is none or it is only zeros (countries without codes). */
export function postalText(code: string | null | undefined, countryCode?: string | null): string {
  if (!hasPostalCode(code)) return "";
  return `, ${getCountryProfile(countryCode || "IN").seo.postalWord.toLowerCase()} ${code}`;
}
export const hasPostalCode = (code?: string | null): code is string => !!code && !/^[0\s-]*$/.test(code);
