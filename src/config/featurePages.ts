// Which pages belong to which site feature. The country registry says which features a country has
// (features: in countryRegistry.ts); this file says where each feature lives. Menus, page guards and
// sitemaps all ask isPathOn(), so switching a feature for a country is one change in the registry.
//
// New page for a feature: add its first path segment below. New feature: add it to CountryFeature in
// the registry (backend) and list its pages here.

import { getCountryProfile, type CountryFeature } from "./countries";

export const FEATURE_PAGES: Record<CountryFeature, string[]> = {
  property: [
    "/buy", "/rent", "/commercial", "/plot", "/coworking-space", "/properties",
    "/post-property-free", "/sell-property-online", "/rent-out-flat", "/rent-out-house",
    "/list-1rk-studio", "/list-builder-floor", "/list-commercial-property", "/list-coworking-space", "/list-farmhouse",
    "/list-industrial-property", "/list-office-space", "/list-plot-for-sale", "/list-shop-for-rent", "/list-warehouse-godown",
  ],
  pg: ["/pg", "/list-pg-hostel"],
  flatmate: ["/flatmate", "/flatmates"],
  projects: ["/new-projects", "/post-project"],
  advisors: ["/agents", "/become-property-advisor"],
  interiors: ["/interior-designers", "/list-interior-business"],
  construction: ["/construction-companies", "/list-construction-company"],
  architect: ["/architects", "/list-architect-naksha-business"],
  pandit: ["/pandit-vastu", "/list-pandit-services"],
  stay: ["/stays", "/list-your-hotel"],
  stampDuty: ["/stamp-duty-calculator"],
  rentalAgreement: ["/rental-agreement"],
  rentReceipt: ["/rent-receipt"],
  homeLoans: ["/home-loans"],
};

/** Plain names for notices ("Pandit & Vastu: not available in the UAE yet"). */
export const FEATURE_NAMES: Record<CountryFeature, string> = {
  property: "Property listings",
  pg: "PG & shared rooms",
  flatmate: "Flatmates",
  projects: "New projects",
  advisors: "Property agents",
  interiors: "Interior designers",
  construction: "Construction companies",
  architect: "Architects",
  pandit: "Pandit & Vastu",
  stay: "Hotels & stays",
  stampDuty: "Stamp duty calculator",
  rentalAgreement: "Rental agreement",
  rentReceipt: "Rent receipt",
  homeLoans: "Home loans",
};

/** The feature this page belongs to when the country doesn't offer it; undefined when the page is offered. */
export function featureOffFor(href: string, countryCode?: string | null): CountryFeature | undefined {
  const feature = featureOfPath(href);
  return feature && !featureOn(feature, countryCode) ? feature : undefined;
}

const BY_SEGMENT = new Map<string, CountryFeature>(
  (Object.entries(FEATURE_PAGES) as [CountryFeature, string[]][]).flatMap(([f, paths]) => paths.map((p) => [p, f] as const)),
);

/** The feature a page or link belongs to (by its first path segment), if any. */
export function featureOfPath(href: string | null | undefined): CountryFeature | undefined {
  if (!href || !href.startsWith("/")) return undefined;
  const first = `/${href.split(/[/?#]/)[1] ?? ""}`;
  return BY_SEGMENT.get(first);
}

/** The country offers this feature. */
export const featureOn = (feature: CountryFeature, countryCode?: string | null) => getCountryProfile(countryCode || undefined).features[feature] !== false;

/** The page or link is offered in this country (pages outside any feature always are). */
export function isPathOn(href: string | null | undefined, countryCode?: string | null): boolean {
  const feature = featureOfPath(href);
  return !feature || featureOn(feature, countryCode);
}

/** A menu / link list without the links this country doesn't offer. */
export function linksFor<T>(items: T[], hrefOf: (item: T) => string | null | undefined, countryCode?: string | null): T[] {
  return items.filter((item) => isPathOn(hrefOf(item), countryCode));
}

/** The country's pages may be listed in the sitemaps (country registry `seo.sitemap`). */
export const countryInSitemap = (countryCode?: string | null) => getCountryProfile(countryCode || undefined).seo.sitemap;

/** A page to list in a sitemap: its country is in the sitemaps and offers it. */
export const isPathInSitemap = (href: string, countryCode?: string | null) => countryInSitemap(countryCode) && isPathOn(href, countryCode);
