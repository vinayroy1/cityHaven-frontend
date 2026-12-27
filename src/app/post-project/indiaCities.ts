import indiaCitiesData from "@/data/india-cities-by-state.json";

type StateCities = { state: string; cities: string[] };
const raw = (indiaCitiesData.states || []) as StateCities[];
const key = (s: string) => s.trim().toLowerCase();

/**
 * The city data lists big cities of other states (Mumbai, Noida, Jaipur, Thane…) under these two union
 * territories, and leaves out the city each is named after. Their list here is that city, plus any city
 * no other state has.
 */
const POLLUTED = new Set(["Chandigarh", "Puducherry"]);
const elsewhere = new Set(raw.filter((s) => !POLLUTED.has(s.state)).flatMap((s) => s.cities.map(key)));

export const INDIA_STATES: StateCities[] = raw.map((s) =>
  POLLUTED.has(s.state) ? { ...s, cities: [s.state, ...s.cities.filter((c) => !elsewhere.has(key(c)))] } : s,
);

export const ALL_INDIA_CITIES: string[] = [...new Set(INDIA_STATES.flatMap((s) => s.cities).filter(Boolean))].sort();

/** States that have a city of this name: more than one for names like Aurangabad or Bilaspur. */
export const statesOfCity = (city: string): string[] => INDIA_STATES.filter((s) => s.cities.some((c) => key(c) === key(city))).map((s) => s.state);

/** The state to show for a city: the chosen one if it fits, the only possible one, or "" when it must be asked. */
export function stateForCity(city: string, chosen: string): string {
  const states = statesOfCity(city);
  if (!states.length || states.includes(chosen)) return chosen;
  return states.length === 1 ? states[0] : "";
}
