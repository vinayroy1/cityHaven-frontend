import { SITE_URL } from "@/constants/seo";
import { PROPERTY_CATEGORY_ORDER, PROPERTY_CATEGORY_PAGES } from "@/constants/propertyListingPages";
import { LISTING_CITIES, TOP_LISTING_CITY_PATHS } from "@/constants/listingCities";

/**
 * Every "list / post your property or business" landing page, in one sitemap:
 * /sitemaps/listing-pages.xml. Kept apart from the main sitemap so Search Console reports their
 * indexing on their own.
 *
 * To extend:
 *  - a new landing page → add it to LISTING_LANDING_PAGES (or PROPERTY_CATEGORY_PAGES for property types);
 *  - city versions of a page (/<path>/<city>) → add the path to TOP_LISTING_CITY_PATHS;
 *  - a new city for all of them → add it to LISTING_CITIES.
 */
export const LISTING_SITEMAP_FILE = "listing-pages.xml";

/**
 * <lastmod> for every URL here. Bump it only when the landing pages' content really changes (new
 * cities, new copy): Google trusts lastmod only while it stays accurate.
 */
export const LISTING_PAGES_UPDATED = "2026-12-10";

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

export type ListingSitemapUrl = { loc: string; priority: number };

export function listingSitemapUrls(): ListingSitemapUrl[] {
  const seen = new Set<string>();
  const out: ListingSitemapUrl[] = [];
  const add = (path: string, priority: number) => {
    if (seen.has(path)) return;
    seen.add(path);
    out.push({ loc: `${SITE_URL}${path}`, priority });
  };
  for (const p of LISTING_LANDING_PAGES) add(p, p === "/post-property-free" ? 0.95 : 0.85);
  for (const k of PROPERTY_CATEGORY_ORDER) add(PROPERTY_CATEGORY_PAGES[k].path, 0.85);
  for (const path of TOP_LISTING_CITY_PATHS) for (const c of LISTING_CITIES) add(`${path}/${c.slug}`, 0.8);
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function listingSitemapXml(): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    listingSitemapUrls()
      .map((u) => `<url><loc>${esc(u.loc)}</loc><lastmod>${LISTING_PAGES_UPDATED}</lastmod><changefreq>weekly</changefreq><priority>${u.priority.toFixed(2)}</priority></url>`)
      .join("\n") +
    `\n</urlset>\n`
  );
}
