import { hasPlaceTitles } from "@/lib/seo/listingTitles";
import { SITE_URL } from "@/constants/seo";
import { PROPERTY_CATEGORY_ORDER, PROPERTY_CATEGORY_PAGES } from "@/constants/propertyListingPages";
import {
  LISTING_CITIES,
  LISTING_CITIES_AE_EXTRA,
  LISTING_CITIES_AU_EXTRA,
  LISTING_CITIES_US_EXTRA,
  LISTING_CITIES_CH_EXTRA,
  LISTING_CITIES_CA_EXTRA,
  LISTING_CITIES_IE_EXTRA,
  LISTING_CITIES_MY_EXTRA,
  LISTING_CITIES_NP_EXTRA,
  LISTING_CITIES_UK_EXTRA,
  LISTING_CITIES_INDIA_EXTRA,
  TOP_LISTING_CITY_PATHS,
  type ListingCity,
} from "@/constants/listingCities";
import { ALL_LOCALITIES_COUNTRIES, getListingLocalities, LOCALITIES_PER_CITY } from "@/lib/seo/listingLocalities";
import { isPathInSitemap } from "@/config/featurePages";
import { countryCodeFromName } from "@/lib/listingPlacePrefill";

/**
 * Sitemaps for the "list / post your property or business" pages, served from /sitemaps/<file>:
 *
 *   listing-pages.xml                  main landing pages + every city page (/rent-out-flat/pune), all countries.
 *                                      Submitted in Search Console on its own: keep its URLs here.
 *   listing-cities-in-<n>.xml          city pages of every other Indian city (LISTING_CITIES_INDIA_EXTRA,
 *                                      ~7,000 incl. small towns), all page types; no locality pages for these.
 *   listing-cities-ae-1.xml            city pages of every other UAE city (LISTING_CITIES_AE_EXTRA, 103), all page types.
 *   listing-cities-np-1.xml            city pages of every other Nepal city (LISTING_CITIES_NP_EXTRA, 252), all page
 *                                      types; no locality pages for these (cityOnly).
 *   listing-cities-<uk|my|ie|au>-1.xml every city in the UK, Malaysia, Ireland, Australia: city pages only.
 *   listing-localities-<cc>-<n>.xml    locality pages (/rent-out-flat/pune/baner) of one country, all page types;
 *                                      <cc> = in, np, bd, lk, ae; <n> = part 1, 2, … by city.
 *                                      UAE: every locality of all 131 cities (ALL_LOCALITIES_COUNTRIES), one part.
 *
 * Locality files are split by country so Search Console shows indexing per country, and into numbered
 * parts so no file passes the 50,000-URL limit as LOCALITIES_PER_CITY grows. The part count is worked out
 * from the city list (no data needed), and parts are always numbered, so file names never change.
 *
 * LISTING_SITEMAP_FILES is the one list: the sitemap index and the /sitemaps route read it.
 *
 * To extend:
 *  - a new landing page → LISTING_LANDING_PAGES (or PROPERTY_CATEGORY_PAGES for property types);
 *  - city versions of a page (/<path>/<city>) → TOP_LISTING_CITY_PATHS;
 *  - a new city → LISTING_CITIES; a new country → also LISTING_SITEMAP_COUNTRIES;
 *  - locality versions of a page (/<path>/<city>/<locality>) → LOCALITY_PAGE_PATHS.
 */
export const LISTING_SITEMAP_FILE = "listing-pages.xml";

/**
 * <lastmod> for every URL here. Bump it only when the landing pages' content really changes (new
 * cities, new copy): Google trusts lastmod only while it stays accurate.
 */
export const LISTING_PAGES_UPDATED = "2026-12-13";
/** Same, for places outside India: their titles got the state or country. */
const WORLD_PAGES_UPDATED = "2026-12-31";
const updatedFor = (c: ListingCity) => (hasPlaceTitles(c) ? WORLD_PAGES_UPDATED : LISTING_PAGES_UPDATED);

/** Countries with listing pages, as used in sitemap file names. */
export const LISTING_SITEMAP_COUNTRIES: ReadonlyArray<{ cc: string; country: ListingCity["country"] }> = [
  { cc: "in", country: "India" },
  { cc: "np", country: "Nepal" },
  { cc: "bd", country: "Bangladesh" },
  { cc: "lk", country: "Sri Lanka" },
  { cc: "ae", country: "UAE" },
];

/** Landing pages without a property category entry. */
export const LISTING_LANDING_PAGES = [
  "/post-property-free",
  "/post-project",
  "/flatmates/post",
  "/list-interior-business",
  "/list-your-hotel",
  "/list-construction-company",
  "/list-architect-naksha-business",
  "/list-pandit-services",
  "/become-property-advisor",
] as const;

/** Page types that have locality pages: the property hub, every property category and the other listing forms. */
export const LOCALITY_PAGE_PATHS: readonly string[] = [
  "/post-property-free",
  ...PROPERTY_CATEGORY_ORDER.map((k) => PROPERTY_CATEGORY_PAGES[k].path),
  ...LISTING_LANDING_PAGES.filter((p) => p !== "/post-property-free"),
];

/** Max URLs per locality file (Google's limit is 50,000; leave headroom). */
const MAX_URLS_PER_FILE = 45_000;
/** Cities per locality file part: every city can have up to LOCALITIES_PER_CITY pages per page type. */
const CITIES_PER_PART = Math.max(1, Math.floor(MAX_URLS_PER_FILE / (LOCALITIES_PER_CITY * LOCALITY_PAGE_PATHS.length)));

const citiesOf = (country: ListingCity["country"]) =>
  [...LISTING_CITIES, ...(country === "UAE" ? LISTING_CITIES_AE_EXTRA : [])].filter((c) => c.city && c.country === country);
const localityFile = (cc: string, part: number) => `listing-localities-${cc}-${part}.xml`;

/** Extra Indian cities per city-page file: one URL per page type each. */
const EXTRA_CITIES_PER_PART = Math.floor(MAX_URLS_PER_FILE / TOP_LISTING_CITY_PATHS.length);
const EXTRA_PARTS = Math.max(1, Math.ceil(LISTING_CITIES_INDIA_EXTRA.length / EXTRA_CITIES_PER_PART));
const extraCityFile = (part: number) => `listing-cities-in-${part}.xml`;
/** Countries with every locality listed are not capped per city, so CITIES_PER_PART does not apply: one part
 *  (UAE: ~1,016 localities × 23 page types ≈ 23,400 URLs). Split by locality count if one ever nears 45,000. */
const partsOf = (country: ListingCity["country"]) =>
  ALL_LOCALITIES_COUNTRIES.has(country) ? 1 : Math.max(1, Math.ceil(citiesOf(country).length / CITIES_PER_PART));
const citiesPerPart = (country: ListingCity["country"]) => (ALL_LOCALITIES_COUNTRIES.has(country) ? Infinity : CITIES_PER_PART);
/** Extra city-page files of other countries: one file each (cities × page types stays far below 45,000). */
const WORLD_CITY_FILES: ReadonlyArray<{ file: string; cities: readonly ListingCity[] }> = [
  { file: "listing-cities-ae-1.xml", cities: LISTING_CITIES_AE_EXTRA },
  { file: "listing-cities-np-1.xml", cities: LISTING_CITIES_NP_EXTRA },
  { file: "listing-cities-uk-1.xml", cities: LISTING_CITIES_UK_EXTRA }, // 1,660 × 23 = 38,180
  { file: "listing-cities-my-1.xml", cities: LISTING_CITIES_MY_EXTRA },
  { file: "listing-cities-ie-1.xml", cities: LISTING_CITIES_IE_EXTRA },
  { file: "listing-cities-au-1.xml", cities: LISTING_CITIES_AU_EXTRA },
  { file: "listing-cities-ch-1.xml", cities: LISTING_CITIES_CH_EXTRA }, // 1,112 × 23 = 25,576
  { file: "listing-cities-ca-1.xml", cities: LISTING_CITIES_CA_EXTRA }, // 1,480 × 23 = 34,040
  // US: 7,522 cities × 23 page types, split 1,900 cities a file (≤ 43,700 URLs each).
  ...Array.from({ length: Math.ceil(LISTING_CITIES_US_EXTRA.length / 1900) }, (_, i) => ({
    file: `listing-cities-us-${i + 1}.xml`,
    cities: LISTING_CITIES_US_EXTRA.slice(i * 1900, (i + 1) * 1900),
  })),
];

/** Every listing sitemap file, in the order they are listed in the sitemap index. */
export const LISTING_SITEMAP_FILES: readonly string[] = [
  LISTING_SITEMAP_FILE,
  ...Array.from({ length: EXTRA_PARTS }, (_, i) => extraCityFile(i + 1)),
  ...WORLD_CITY_FILES.map((f) => f.file),
  ...LISTING_SITEMAP_COUNTRIES.flatMap(({ cc, country }) =>
    Array.from({ length: partsOf(country) }, (_, i) => localityFile(cc, i + 1)),
  ),
];

type SitemapUrl = { path: string; priority: number; updated?: string };

/** The city's country offers this page type (country registry `features`); India offers all, so its files are unchanged. */
const offeredIn = (path: string, c: ListingCity) => isPathInSitemap(path, countryCodeFromName(c.country));

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const urlset = (urls: SitemapUrl[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls
    .slice(0, 50000)
    .map(
      (u) =>
        `<url><loc>${esc(`${SITE_URL}${u.path}`)}</loc><lastmod>${u.updated ?? LISTING_PAGES_UPDATED}</lastmod><changefreq>weekly</changefreq><priority>${u.priority.toFixed(2)}</priority></url>`,
    )
    .join("\n") +
  `\n</urlset>\n`;

/** listing-pages.xml: landing pages, then every city page (same URLs as before the locality split). */
function landingAndCityUrls(): SitemapUrl[] {
  const seen = new Set<string>();
  const out: SitemapUrl[] = [];
  const add = (path: string, priority: number, updated?: string) => {
    if (seen.has(path)) return;
    seen.add(path);
    out.push({ path, priority, updated });
  };
  for (const p of LISTING_LANDING_PAGES) add(p, p === "/post-property-free" ? 0.95 : 0.85);
  for (const k of PROPERTY_CATEGORY_ORDER) add(PROPERTY_CATEGORY_PAGES[k].path, 0.85);
  for (const path of TOP_LISTING_CITY_PATHS) for (const c of LISTING_CITIES) if (offeredIn(path, c)) add(`${path}/${c.slug}`, 0.8, updatedFor(c));
  return out;
}

/** One part of the extra Indian city pages: its slice of cities, every page type. */
function extraCityUrls(part: number): SitemapUrl[] {
  const cities = LISTING_CITIES_INDIA_EXTRA.slice((part - 1) * EXTRA_CITIES_PER_PART, part * EXTRA_CITIES_PER_PART);
  return TOP_LISTING_CITY_PATHS.flatMap((path) => cities.map((c) => ({ path: `${path}/${c.slug}`, priority: 0.6 })));
}

/** City pages of one country's extra cities, every page type. */
const worldCityUrls = (cities: readonly ListingCity[]): SitemapUrl[] =>
  TOP_LISTING_CITY_PATHS.flatMap((path) => cities.filter((c) => offeredIn(path, c)).map((c) => ({ path: `${path}/${c.slug}`, priority: 0.6, updated: updatedFor(c) })));

/** One part of a country's locality pages: its slice of cities, every page type. */
async function localityUrls(country: ListingCity["country"], part: number): Promise<SitemapUrl[]> {
  const per = citiesPerPart(country);
  const cities = citiesOf(country).slice((part - 1) * per, part * per);
  const lists: Array<Array<{ key: string }>> = [];
  for (let i = 0; i < cities.length; i += 8) {
    lists.push(...(await Promise.all(cities.slice(i, i + 8).map((c) => getListingLocalities(c)))));
  }
  return LOCALITY_PAGE_PATHS.flatMap((path) =>
    cities.flatMap((c, j) => (offeredIn(path, c) ? lists[j].map((l) => ({ path: `${path}/${c.slug}/${l.key}`, priority: 0.7, updated: updatedFor(c) })) : [])),
  );
}

/** XML for one listing sitemap file, or null when the name is not one of LISTING_SITEMAP_FILES. */
export async function listingSitemapXml(file: string): Promise<string | null> {
  const name = file.toLowerCase();
  if (name === LISTING_SITEMAP_FILE) return urlset(landingAndCityUrls());
  for (let part = 1; part <= EXTRA_PARTS; part++) {
    if (name === extraCityFile(part)) return urlset(extraCityUrls(part));
  }
  const world = WORLD_CITY_FILES.find((f) => f.file === name);
  if (world) return urlset(worldCityUrls(world.cities));
  for (const { cc, country } of LISTING_SITEMAP_COUNTRIES) {
    for (let part = 1; part <= partsOf(country); part++) {
      if (name === localityFile(cc, part)) return urlset(await localityUrls(country, part));
    }
  }
  return null;
}
