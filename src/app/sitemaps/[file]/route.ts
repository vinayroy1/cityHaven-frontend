import { projectDetailPath, projectSearchPath, projectStatusPath, PROJECT_STATUS_SLUGS } from "@/app/new-projects/lib/projectUrls";
/**
 * /sitemaps/{file}.xml -> Direct top-level access for Google Search Console
 * e.g. /sitemaps/uk.xml, /sitemaps/my.xml, etc.
 */
import { SITE_URL } from "@/constants/seo";
import { getGuideCities, getGuideCityPage, guideCityKey } from "@/components/nearby/guideData";
import { PREFIX_TO_COUNTRY } from "@/app/nearby/_views/prefix";
import { getAllProjectsForSitemap, projectsForSitemap } from "@/lib/seo/projectSitemaps";
import { LISTING_SITEMAP_FILE, listingSitemapXml, localitySitemapXml } from "@/lib/seo/listingSitemap";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const prefix = file.replace(/\.xml$/, "").toLowerCase();
  if (file.endsWith(".xml") && prefix.startsWith("projects-")) return projectSitemap(prefix.slice("projects-".length));
  if (file.toLowerCase() === LISTING_SITEMAP_FILE) {
    return new Response(listingSitemapXml(), {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  }
  const localityXml = await localitySitemapXml(file);
  if (localityXml !== null) {
    return new Response(localityXml, {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  }
  const cc = Object.hasOwn(PREFIX_TO_COUNTRY, prefix) ? PREFIX_TO_COUNTRY[prefix] : undefined;
  if (!file.endsWith(".xml") || !cc) return new Response("Not found", { status: 404 });

  const cities = await getGuideCities(cc);
  if (!cities.length) return new Response("Unavailable", { status: 503, headers: { "Retry-After": "3600" } });

  const urls: Array<{ loc: string; priority: string }> = [];
  for (let i = 0; i < cities.length; i += 6) {
    const batch = cities.slice(i, i + 6);
    const pages = await Promise.all(batch.map((c) => getGuideCityPage(guideCityKey(c))));
    batch.forEach((c, j) => {
      const key = guideCityKey(c);
      if (!key.startsWith(`${prefix}/`)) return;
      const locs = pages[j]?.localities ?? [];
      if (!locs.length) return;
      urls.push({ loc: `${SITE_URL}/nearby/${key}`, priority: "0.6" });
      for (const l of locs) urls.push({ loc: `${SITE_URL}/nearby/${key}/${l.key}`, priority: "0.5" });
    });
  }
  if (!urls.length) return new Response("Not found", { status: 404 });

  // No lastmod: there is no real change date here, and one that is always "now" gets ignored by Google.
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .slice(0, 50000)
      .map((u) => `<url><loc>${esc(u.loc)}</loc><changefreq>monthly</changefreq><priority>${u.priority}</priority></url>`)
      .join("\n") +
    `\n</urlset>\n`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}

/** /sitemaps/projects-<state>.xml: the state's project city pages, their status pages, and every project page. */
async function projectSitemap(key: string): Promise<Response> {
  const all = await getAllProjectsForSitemap();
  if (!all.length) return new Response("Unavailable", { status: 503, headers: { "Retry-After": "3600" } });
  const projects = projectsForSitemap(key, all);
  if (!projects || !projects.length) return new Response("Not found", { status: 404 });

  // lastmod = real data dates only: a project's updatedAt, and for a city / status page the newest
  // updatedAt among its projects. Never "now" (an always-fresh lastmod is ignored by Google).
  const newest = new Map<string, string>();
  const bump = (path: string, at: string | null | undefined) => {
    if (!at || Number.isNaN(Date.parse(at))) return;
    const cur = newest.get(path);
    if (!cur || Date.parse(at) > Date.parse(cur)) newest.set(path, at);
  };
  for (const p of projects) {
    if (!p.cityName) continue;
    bump(projectSearchPath(p.cityName, [], p.countryCode), p.updatedAt);
    if (p.status) bump(projectStatusPath(p.cityName, [], p.countryCode, p.status), p.updatedAt);
  }
  const cityPaths = [...new Set(projects.filter((p) => p.cityName).map((p) => projectSearchPath(p.cityName ?? "", [], p.countryCode)))];
  // City status pages (/new-projects/patna/ready-to-move) with enough projects to be indexed
  // (same 5-project bar as the page's robots tag).
  const statusCounts = new Map<string, { city: string; cc: string | null | undefined; status: string; n: number }>();
  const statuses = new Set<string>(Object.values(PROJECT_STATUS_SLUGS));
  for (const p of projects) {
    if (!p.cityName || !p.status || !statuses.has(p.status)) continue;
    const key = `${p.countryCode ?? ""}|${p.cityName.toLowerCase()}|${p.status}`;
    const row = statusCounts.get(key) ?? { city: p.cityName, cc: p.countryCode, status: p.status, n: 0 };
    row.n++;
    statusCounts.set(key, row);
  }
  const statusPaths = [...new Set([...statusCounts.values()].filter((r) => r.n >= 5).map((r) => projectStatusPath(r.city, [], r.cc, r.status)))];
  const rows = [
    ...cityPaths.map((path) => ({ loc: `${SITE_URL}${path}`, lastmod: newest.get(path), freq: "daily", priority: "0.8" })),
    ...statusPaths.map((path) => ({ loc: `${SITE_URL}${path}`, lastmod: newest.get(path), freq: "daily", priority: "0.75" })),
    ...projects.map((p) => ({ loc: `${SITE_URL}${projectDetailPath(p)}`, lastmod: p.updatedAt || undefined, freq: "weekly", priority: "0.7" })),
  ];
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    rows
      .slice(0, 50000)
      .map((u) => `<url><loc>${esc(u.loc)}</loc>${u.lastmod && !Number.isNaN(Date.parse(u.lastmod)) ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ""}<changefreq>${u.freq}</changefreq><priority>${u.priority}</priority></url>`)
      .join("\n") +
    `\n</urlset>\n`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
