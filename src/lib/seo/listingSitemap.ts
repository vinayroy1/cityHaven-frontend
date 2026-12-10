import { SITE_URL } from "@/constants/seo";
import { PROPERTY_CATEGORY_ORDER, PROPERTY_CATEGORY_PAGES } from "@/constants/propertyListingPages";
import { LISTING_CITIES, TOP_LISTING_CITY_PATHS } from "@/constants/listingCities";
import { getListingLocalities } from "@/lib/seo/listingLocalities";

const LISTING_SEO_PROPERTY_PATH = "/post-property-free";

/**
 * Every "list / post your property or business" landing page, in one sitemap:
 * /sitemaps/listing-pages.xml. Kept apart from the main sitemap so Search Console reports their
 * indexing on their own.
 *
 * To extend:
 *  - a new landing page → add it to LISTING_LANDING_PAGES (or PROPERTY_CATEGORY_PAGES for property types);
 *  - city versions of a page (/<path>/<city>) → add the path to TOP_LISTING_CITY_PATHS;
 *  - a new city for all of them → add it to LISTING_CITIES.
 *  - locality pages (/<path>/<city>/<locality>) → LOCALITY_SITEMAP_FILES below, one file per page type.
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

// ---------------------------------------------------------------------------
// Locality pages (/rent-out-flat/pune/kharadi): one sitemap per page type, so each file stays far under the
// 50,000-URL limit (cities × LOCALITIES_PER_CITY) and Search Console reports each type on its own.
// ---------------------------------------------------------------------------

/** Page types that have locality pages: the property hub and every property category. */
export const LOCALITY_PAGE_PATHS: readonly string[] = [
  LISTING_SEO_PROPERTY_PATH,
  ...PROPERTY_CATEGORY_ORDER.map((k) => PROPERTY_CATEGORY_PAGES[k].path),
];
const LOCALITY_SITEMAP_PREFIX = "listing-localities-";

/** listing-localities-rent-out-flat.xml, … */
export const LOCALITY_SITEMAP_FILES = LOCALITY_PAGE_PATHS.map((p) => `${LOCALITY_SITEMAP_PREFIX}${p.slice(1)}.xml`);

/** XML for one locality sitemap file, or null when the file name is not one of ours. */
export async function localitySitemapXml(file: string): Promise<string | null> {
  const name = file.toLowerCase();
  if (!name.startsWith(LOCALITY_SITEMAP_PREFIX) || !name.endsWith(".xml")) return null;
  const path = `/${name.slice(LOCALITY_SITEMAP_PREFIX.length, -".xml".length)}`;
  if (!LOCALITY_PAGE_PATHS.includes(path)) return null;

  const urls: string[] = [];
  const cities = LISTING_CITIES.filter((c) => c.city);
  for (let i = 0; i < cities.length; i += 8) {
    const batch = cities.slice(i, i + 8);
    const lists = await Promise.all(batch.map((c) => getListingLocalities(c)));
    batch.forEach((c, j) => {
      for (const l of lists[j]) urls.push(`${SITE_URL}${path}/${c.slug}/${l.key}`);
    });
  }
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .slice(0, 50000)
      .map((u) => `<url><loc>${esc(u)}</loc><lastmod>${LISTING_PAGES_UPDATED}</lastmod><changefreq>weekly</changefreq><priority>0.70</priority></url>`)
      .join("\n") +
    `\n</urlset>\n`
  );
}
