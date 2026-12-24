import { DEFAULT_COUNTRY, PROFILE_LIST, getCountryProfile, isCountryCode } from "@/config/countries";

/**
 * /nearby URL prefixes. India has none (existing indexed URLs stay as they are); every other
 * country lives under /nearby/{prefix}/… Must match guideCountryPrefix() in the backend.
 */
export const PREFIX_TO_COUNTRY: Record<string, string> = Object.fromEntries(
  PROFILE_LIST.filter((p) => p.seo.urlPrefix).map((p) => [p.seo.urlPrefix, p.code]),
);

export const isCountryPrefix = (s: string) => Object.hasOwn(PREFIX_TO_COUNTRY, s.toLowerCase());

/** Prefixes to try when an old unprefixed foreign URL (/nearby/dubai/…) is requested. */
export const COUNTRY_PREFIXES = Object.keys(PREFIX_TO_COUNTRY);

/** "AE" -> "ae/", "IN" -> "" (prepend to a city key). */
export const countryPrefixPath = (cc?: string | null) => {
  const p = isCountryCode(cc) ? getCountryProfile(cc).seo.urlPrefix : "";
  return p ? `${p}/` : "";
};

/** Country of a city key: "ae/dubai" -> "AE", "mumbai" -> "IN". */
export const countryOfKey = (cityKey: string) => {
  const i = cityKey.indexOf("/");
  return (i > 0 && PREFIX_TO_COUNTRY[cityKey.slice(0, i).toLowerCase()]) || DEFAULT_COUNTRY;
};
