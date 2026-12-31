// Google titles of the "list with Awasio" city and locality pages: at most TITLE_MAX characters, never cut,
// and never the same on two pages. src/lib/seo/__tests__/listingTitles.test.ts checks every city page in the build.
import {
  LISTING_CITIES, LISTING_CITIES_AE_EXTRA, LISTING_CITIES_AU_EXTRA, LISTING_CITIES_CA_EXTRA, LISTING_CITIES_CH_EXTRA,
  LISTING_CITIES_IE_EXTRA, LISTING_CITIES_MY_EXTRA, LISTING_CITIES_NP_EXTRA, LISTING_CITIES_UK_EXTRA,
  LISTING_CITIES_US_EXTRA, LISTING_STATES, listingPlaceName, type ListingCity,
} from "@/constants/listingCities";
import type { ListingSeo } from "@/constants/listingSeo";
import { fitTitle, TITLE_MAX } from "@/lib/seo/fitMeta";

/** Countries whose people write a city with its state code ("Austin, TX"). A new state must be added here. */
const STATE_CODES: Partial<Record<ListingCity["country"], Record<string, string>>> = {
  "United States": {
    Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT",
    Delaware: "DE", "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL",
    Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD",
    Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT",
    Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY",
    "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA",
    "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT",
    Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY",
  },
  Canada: {
    Alberta: "AB", "British Columbia": "BC", Manitoba: "MB", "New Brunswick": "NB", "Newfoundland and Labrador": "NL",
    "Nova Scotia": "NS", Ontario: "ON", "Prince Edward Island": "PE", Quebec: "QC", Saskatchewan: "SK",
    "Northwest Territories": "NT", Nunavut: "NU", Yukon: "YT",
  },
  Australia: {
    "New South Wales": "NSW", Victoria: "VIC", Queensland: "QLD", "South Australia": "SA", "Western Australia": "WA",
    Tasmania: "TAS", "Northern Territory": "NT", "Australian Capital Territory": "ACT",
  },
};
const SHORT_COUNTRY: Partial<Record<ListingCity["country"], string>> = { "United Kingdom": "UK" };

/** Places too long for any title even with the form's short name, by slug: the name people use. */
const SHORT_PLACE: Record<string, string> = {
  "harbour-main-chapel-s-cove-lakeview-nl": "Harbour Main",
  "long-harbour-mount-arlington-heights-nl": "Long Harbour",
  "sainte-catherine-de-la-jacques-cartier-qc": "Sainte-Catherine-J.-Cartier",
  "erlenbach-im-simmental": "Erlenbach Simmental",
  "les-geneveys-sur-coffrane": "Geneveys-sur-Coffrane",
  "bandar-al-muktafi-billah-shah": "Al-Muktafi Billah Shah",
  "bukit-dinding-selangau-mukah": "Bukit Dinding",
  "bonadelle-ranchos-madera-ranchos-ca": "Bonadelle Ranchos",
  "central-14th-street-wmata-northern-bus-barn-dc": "Northern Bus Barn",
  "chesapeake-ranch-estates-drum-point-md": "Chesapeake Ranch",
  "coldstream-homestead-montebello-md": "Coldstream Homestead",
  "irvine-health-and-science-complex-ca": "Irvine Health Complex",
  "makakilo-kapolei-honokai-hale-hi": "Makakilo Kapolei",
  "marine-corps-base-hawaii-mcbh-hi": "MCB Hawaii",
  "mililani-mauka-launani-valley-hi": "Mililani Mauka Launani",
  "socorro-mission-number-1-colonia-tx": "Socorro Mission No. 1",
  "southwest-center-city-philadelphia-pa": "SW Center City",
  "va-boston-healthcare-system-brockton-campus-ma": "VA Boston, Brockton",
};

/** Indian titles are unchanged for now: foreign pages go first (31 Dec 2026), India after Search Console looks fine. */
export const hasPlaceTitles = (c: ListingCity) => c.country !== "India";

const nameKey = (c: ListingCity) => `${c.country}|${listingPlaceName(c).toLowerCase()}`;
let shared: Set<string> | undefined;
/** Two places of one country with the same name ("Newport" in Wales and England). */
function isSharedName(c: ListingCity): boolean {
  if (!shared) {
    const slugs = new Map<string, Set<string>>();
    for (const p of [
      ...LISTING_CITIES, ...LISTING_STATES, ...LISTING_CITIES_AE_EXTRA, ...LISTING_CITIES_AU_EXTRA, ...LISTING_CITIES_CA_EXTRA,
      ...LISTING_CITIES_CH_EXTRA, ...LISTING_CITIES_IE_EXTRA, ...LISTING_CITIES_MY_EXTRA, ...LISTING_CITIES_NP_EXTRA,
      ...LISTING_CITIES_UK_EXTRA, ...LISTING_CITIES_US_EXTRA,
    ]) {
      const k = nameKey(p);
      slugs.set(k, (slugs.get(k) ?? new Set()).add(p.slug));
    }
    shared = new Set([...slugs].filter(([, s]) => s.size > 1).map(([k]) => k));
  }
  return shared.has(nameKey(c));
}

/** What follows the city: its state code, its state when the name is shared, else the country. */
export function placeRegion(c: ListingCity): string {
  const codes = STATE_CODES[c.country];
  if (codes) return codes[c.state] ?? c.state;
  if (c.city && isSharedName(c)) return c.state.replace(/^County /, "Co. ");
  return SHORT_COUNTRY[c.country] ?? c.country;
}

/** "Hausen am Albis / Hausen (Dorf)" → "Hausen am Albis"; only used when the full name fits no title. */
const shortPlaceName = (c: ListingCity) =>
  SHORT_PLACE[c.slug] ?? listingPlaceName(c).replace(/\s*\([^)]*\)/g, "").split(" / ")[0].trim();

const fill = (s: ListingSeo, template: string | undefined, place: string) =>
  template ? template.replace("{city}", place) : `${s.title} in ${place}`;

/** Title candidates for a place, fullest first; every one keeps the place so city pages never share a title. */
function placeTitles(s: ListingSeo, place: string): string[] {
  const full = fill(s, s.cityTitle, place);
  const bare = s.cityTitleBare
    ? s.cityTitleBare.replace("{city}", place)
    : s.cityTitle
      ? full.split(":")[0].trim()
      : `${s.title.split(":")[0].trim()} in ${place}`;
  return [full, ...(s.cityTitleShort ? [fill(s, s.cityTitleShort, place)] : []), bare];
}
/** The same, then the form's short name: "List Your Hotel Free in …", "List Your Hotel in …". */
const withShortName = (s: ListingSeo, place: string) => [
  ...placeTitles(s, place),
  `${s.shortTitle} Free in ${place}`,
  `${s.shortTitle} in ${place}`,
];

/** "List Property in " + as many whole words of the locality as fit + ", Umm Al Quwain". */
function squeezeLocality(start: string, locality: string, end: string): string {
  const words = locality.split(" ");
  while (words.length > 1 && (start + words.join(" ") + end).length > TITLE_MAX) words.pop();
  return start + words.join(" ").replace(/[\s,/&-]+$/, "") + end;
}

/**
 * Google cuts desktop titles past ~60 chars: use the first candidate that fits, with " | Awasio" only if it still
 * fits, so a fuller title beats a branded shorter one (see lib/seo/fitMeta).
 */
export const fitListingTitle = (candidates: string[]) => {
  const fits = candidates.find((t) => t.length <= TITLE_MAX);
  return fitTitle(fits ? [fits] : candidates);
};

/** Title of a listing form's city page, or of its locality page. */
export function listingPlaceTitle(s: ListingSeo, c: ListingCity, locality?: { name: string }): string {
  const city = listingPlaceName(c);
  if (!hasPlaceTitles(c)) {
    // Long "Locality, City" names fall back to the locality alone before anything is cut.
    return fitListingTitle(
      locality ? [...placeTitles(s, `${locality.name}, ${city}`), ...placeTitles(s, locality.name).slice(-1)] : placeTitles(s, city),
    );
  }
  const region = placeRegion(c);
  if (locality) {
    const inCity = `${locality.name}, ${city}`;
    // The country only when a full title still fits; the city already tells the pages apart.
    return fitListingTitle([
      ...placeTitles(s, `${inCity}, ${region}`).slice(0, -1),
      ...withShortName(s, inCity),
      ...withShortName(s, `${locality.name}, ${shortPlaceName(c)}`),
      ...withShortName(s, `${locality.name}, ${region}`),
      // Locality names come from the database, so a very long one loses its last words here, never the city.
      squeezeLocality(`${s.shortTitle} in `, locality.name, `, ${shortPlaceName(c)}`),
    ]);
  }
  return fitListingTitle([...withShortName(s, `${city}, ${region}`), ...withShortName(s, `${shortPlaceName(c)}, ${region}`)]);
}
