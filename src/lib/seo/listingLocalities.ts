// Localities that get their own "list with Awasio" page (/rent-out-flat/pune/kharadi, …): the top
// LOCALITIES_PER_CITY of each listing city, from the locality-guide data. Same set for every page type, so a
// city's locality links stay stable. Raise LOCALITIES_PER_CITY to add more pages (sitemaps follow).
import { cache } from "react";
import { getGuideCityPage } from "@/components/nearby/guideData";
import { getListingCity, type ListingCity } from "@/constants/listingCities";

export const LOCALITIES_PER_CITY = 20;
/** Countries where every locality of a city gets pages (no LOCALITIES_PER_CITY cap, no street/building filter). */
export const ALL_LOCALITIES_COUNTRIES: ReadonlySet<ListingCity["country"]> = new Set(["UAE"]);

export type ListingLocality = { name: string; key: string };

/** Streets and single buildings are localities in our data, but not areas people list in ("Napier Road",
 *  "Suyojan Society"). */
const STREET = /\b(road|rd|lane|line|marg|street|chowk|cross|main)\b/i;
const BUILDING = /\b(society|housing|co-?operative|apartments?|residency|complex|towers?|heights)\b/i;
/** Address-like names from the data ("Kumarun Purba Barddhaman, West Bengal,713121"): not a locality name. */
const ADDRESS = /\d{4,}|,.*,/;

/** Display name: "Jayaprakash (J.P.) Nagar, Cauvery Nagar" → "Jayaprakash Nagar". The URL key is unchanged. */
export const cleanLocalityName = (name: string) =>
  name
    .replace(/\s*\([^)]*\)/g, "")
    .split(",")[0]
    .replace(/\s+/g, " ")
    .trim();

/** The city's top localities: most nearby places first, then shorter (area-like) names. */
export const getListingLocalities = cache(async (city: ListingCity): Promise<ListingLocality[]> => {
  if (city.cityOnly) return []; // no locality pages: never link to one
  const page = await getGuideCityPage(city.guideKey ?? city.slug);
  if (!page?.localities.length) return [];
  const cityName = city.city.toLowerCase();
  const all = ALL_LOCALITIES_COUNTRIES.has(city.country); // UAE "Jumeirah Lake Towers" is an area, not a building
  const seen = new Set<string>();
  return page.localities
    .filter((l) => l.key && !ADDRESS.test(l.name) && (all || (!STREET.test(l.name) && !BUILDING.test(l.name))))
    .map((l) => ({ ...l, name: cleanLocalityName(l.name) }))
    .filter((l) => l.name.length >= 3 && l.name.toLowerCase() !== cityName)
    .sort((a, b) => b.landmarks - a.landmarks || a.name.length - b.name.length || a.name.localeCompare(b.name))
    .filter((l) => {
      const n = l.name.toLowerCase().trim();
      if (seen.has(n)) return false;
      seen.add(n);
      return true;
    })
    .slice(0, all ? undefined : LOCALITIES_PER_CITY)
    .map((l) => ({ name: l.name, key: l.key }));
});

/** Other localities linked from a locality page: capped, as UAE cities list every locality (Dubai ~260).
 *  The city page links them all, so every locality stays reachable. */
export const siblingLocalities = (all: ListingLocality[], currentKey: string) =>
  all.filter((l) => l.key !== currentKey).slice(0, LOCALITIES_PER_CITY + 10);

/** City + locality for a locality page, or null when the pair is not one of our listing pages. */
export async function resolveListingLocality(
  citySlug: string,
  localityKey: string,
): Promise<{ city: ListingCity; locality: ListingLocality; siblings: ListingLocality[] } | null> {
  const city = getListingCity(citySlug);
  if (!city?.city || city.cityOnly) return null; // state slugs and city-only cities have no localities
  const all = await getListingLocalities(city);
  const locality = all.find((l) => l.key === localityKey.toLowerCase());
  if (!locality) return null;
  return { city, locality, siblings: all.filter((l) => l !== locality) };
}
