/**
 * /nearby/sitemap.xml — locality guide pages for the top 100 cities: one city guide page each
 * plus every indexable locality (enough landmarks, one page per shared map point).
 */
import type { MetadataRoute } from "next";
import { SITE_URL } from "@/constants/seo";
import { getGuideCities, getGuideCityPage, guideCityKey } from "@/components/nearby/guideData";

// Generated per request (data fetches below are cached for 24h). A build-time prerender would
// bake in an empty list whenever the backend is unreachable during `next build`.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cities = await getGuideCities();
  // Never serve (or cache) an empty guide sitemap because the API was briefly unavailable.
  if (!cities.length) throw new Error("locality guide cities unavailable");
  // No lastModified: the guide data has no real change date, and one that is always "now" teaches
  // Google to ignore lastmod for the whole site.
  const out: MetadataRoute.Sitemap = [{ url: `${SITE_URL}/nearby`, changeFrequency: "monthly", priority: 0.7 }];

  // Small batches: 100 parallel requests overload the backend and silently drop cities.
  const perCity: Awaited<ReturnType<typeof getGuideCityPage>>[] = [];
  for (let i = 0; i < cities.length; i += 6) {
    perCity.push(...(await Promise.all(cities.slice(i, i + 6).map((c) => getGuideCityPage(guideCityKey(c))))));
  }
  cities.forEach((c, i) => {
    const key = guideCityKey(c);
    out.push({ url: `${SITE_URL}/nearby/${key}`, changeFrequency: "monthly", priority: 0.6 });
    for (const l of perCity[i]?.localities ?? []) {
      out.push({ url: `${SITE_URL}/nearby/${key}/${l.key}`, changeFrequency: "monthly", priority: 0.5 });
    }
  });
  return out;
}
