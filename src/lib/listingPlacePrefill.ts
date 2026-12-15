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

const COUNTRY_CODES: Record<string, string> = { India: "IN", Nepal: "NP", Bangladesh: "BD", "Sri Lanka": "LK", UAE: "AE", "United Kingdom": "GB", Malaysia: "MY", Ireland: "IE", Australia: "AU" };
/** "India" → "IN" (forms that store a country code). */
export const prefillCountryCode = (p: ListingPlacePrefill) => COUNTRY_CODES[p.country] ?? "IN";
