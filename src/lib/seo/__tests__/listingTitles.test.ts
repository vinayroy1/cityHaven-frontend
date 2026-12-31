/** @jest-environment node */
// Runs in the build: a new city, country or form can't bring back shared, cut or too long Google titles,
// or a state the listing form doesn't know.
import * as lists from "@/constants/listingCities";
import { LISTING_SEO, type ListingSeo } from "@/constants/listingSeo";
import { COUNTRY_LIST } from "@/config/countries";
import { countryCodeFromName } from "@/lib/listingPlacePrefill";
import { TITLE_MAX } from "@/lib/seo/fitMeta";
import { hasPlaceTitles, listingPlaceTitle, placeRegion } from "@/lib/seo/listingTitles";

const { getListingCity, TOP_LISTING_CITY_PATHS } = lists;
const rows = Object.entries(lists).flatMap(([k, v]) => (k.startsWith("LISTING_") && Array.isArray(v) ? (v as lists.ListingCity[]) : []));
/** One per page address, as the pages look it up. */
const places = [...new Set(rows.map((c) => c.slug))].map((slug) => getListingCity(slug)!);
const forms: ListingSeo[] = TOP_LISTING_CITY_PATHS.map((path) => Object.values(LISTING_SEO).find((s) => s.path === path)!);
const first = (xs: string[]) => xs.slice(0, 10);

test("every listing page type has its form", () => {
  expect(forms.every(Boolean)).toBe(true);
  expect(new Set(forms.map((f) => f.shortTitle)).size).toBe(forms.length);
});

test("every place is in a country and state the listing form knows", () => {
  const regions = new Map(COUNTRY_LIST.map((c) => [c.code as string, new Set<string>(c.regions ?? [])]));
  const bad = places.filter((c) => {
    const known = regions.get(countryCodeFromName(c.country));
    return !known || (known.size > 0 && !known.has(c.state));
  });
  expect(first(bad.map((c) => `${c.slug}: ${c.state}, ${c.country}`))).toEqual([]);
});

test("no place name is broken data", () => {
  expect(first(places.filter((c) => /https?:|duplicate of/i.test(c.city)).map((c) => c.slug))).toEqual([]);
});

test("every city page title fits, is not cut, names its region and is used once", () => {
  const seen = new Map<string, string>();
  const wrong: string[] = [];
  for (const c of places) {
    const own = hasPlaceTitles(c); // Indian titles only count as taken
    const region = own ? placeRegion(c) : "";
    for (const s of forms) {
      const title = listingPlaceTitle(s, c);
      const page = `${s.path}/${c.slug}`;
      if (own) {
        if (title.length > TITLE_MAX || title.includes("…")) wrong.push(`too long: ${page} "${title}"`);
        else if (!title.includes(`, ${region}`)) wrong.push(`no region: ${page} "${title}"`);
        const other = seen.get(title);
        if (other) wrong.push(`same as ${other}: ${page} "${title}"`);
      }
      seen.set(title, page);
    }
  }
  expect(first(wrong)).toEqual([]);
}, 60_000);

test("a very long locality name keeps the title whole, with its city", () => {
  const name = "The Palm Jebel Ali Waterhomes Show Village and Environmental Marine Research Center";
  for (const s of forms) {
    const title = listingPlaceTitle(s, getListingCity("dubai")!, { name });
    expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(title).toMatch(/^[^…]*The Palm[^…]*, Dubai( \| Awasio)?$/);
  }
});
