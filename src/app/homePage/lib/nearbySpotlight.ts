/**
 * Server-only loader for the home page "Nearby" spotlight: a few popular localities per country with
 * their score and nearest landmarks. Uses the same API as /nearby (cached 24h there).
 */
import { connectivityScore } from "@/components/nearby/LocalityGuide";
import { categoryOf, type CategoryKey, type ExplorerItem } from "@/components/nearby/nearbyCategories";
import { loadPopularLocalities, POPULAR_LOCALITIES } from "@/components/nearby/popularLocalities";

export type SpotlightStop = { cat: CategoryKey; name: string; km: number };
/** Sent to the browser for every country: only what the card shows. */
export type SpotlightLocality = {
  name: string;
  slug: string;
  score: number;
  verdict: string;
  stops: SpotlightStop[];
};

const TILES = 6;

/**
 * Tiles in order, each with the distance (km) past which it says nothing about the area: cities without a
 * metro have a "nearest" one in another city. The last ones only fill the places of those left out.
 */
const CATS: Array<[CategoryKey, number]> = [
  ["metro", 5], ["hospital", 10], ["school", 10], ["mall", 10], ["it", 15], ["airport", 60],
  ["supermarket", 5], ["bus", 10], ["park", 5], ["rail", 10],
];

export function spotlightStops(items: ExplorerItem[]): SpotlightStop[] {
  const stops: SpotlightStop[] = [];
  for (const [cat, maxKm] of CATS) {
    if (stops.length === TILES) break;
    const nearest = items.filter((i) => categoryOf(i) === cat).sort((a, b) => a.distanceKm - b.distanceKm)[0];
    if (nearest && nearest.distanceKm <= maxKm) stops.push({ cat, name: nearest.name, km: nearest.distanceKm });
  }
  return stops;
}

/** Spotlight localities for every portal country, keyed by country code (picked client-side). */
export async function getNearbySpotlightByCountry(): Promise<Record<string, SpotlightLocality[]>> {
  const entries = await Promise.all(
    Object.keys(POPULAR_LOCALITIES).map(async (cc) => [cc, await loadCountry(cc).catch(() => [])] as const),
  );
  return Object.fromEntries(entries);
}

async function loadCountry(countryCode: string): Promise<SpotlightLocality[]> {
  const list = await loadPopularLocalities(countryCode, 5);
  return list
    .map(({ name, slug, items }) => {
      const { score, verdict } = connectivityScore(items);
      return { name, slug, score, verdict, stops: spotlightStops(items) };
    })
    .filter((l) => l.stops.length >= 3)
    .slice(0, 4);
}
