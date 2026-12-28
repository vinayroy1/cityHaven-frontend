import { internalHeaders } from "@/components/nearby/guideData";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { toInternalApiUrl } from "@/lib/api/internalApi";
import { isPathInSitemap } from "@/config/featurePages";

/**
 * Project pages are split into one sitemap per state (/sitemaps/projects-<state>.xml) so each file stays
 * small and Search Console reports coverage per state. Projects in states without their own file go to
 * /sitemaps/projects-other.xml.
 */
export const PROJECT_SITEMAP_STATES: Record<string, string> = {
  haryana: "Haryana",
  jharkhand: "Jharkhand",
  bihar: "Bihar",
  "uttar-pradesh": "Uttar Pradesh",
  "west-bengal": "West Bengal",
  assam: "Assam",
  gujarat: "Gujarat",
  karnataka: "Karnataka",
  "madhya-pradesh": "Madhya Pradesh",
  chhattisgarh: "Chhattisgarh",
  uttarakhand: "Uttarakhand",
};

export const PROJECT_SITEMAP_FILES = [...Object.keys(PROJECT_SITEMAP_STATES), "other"].map((k) => `projects-${k}.xml`);

export type SitemapProject = { slug: string; cityName?: string | null; stateName?: string | null; countryCode?: string | null; updatedAt?: string | null; status?: string | null };

const PAGE_SIZE = 100; // the search API's maximum
const MAX_PAGES = 400; // 40k projects (production has ~26k; 200 pages cut the list at 20k)

const PARALLEL = 8; // search pages fetched at once
const LIST_TTL_MS = 6 * 60 * 60 * 1000;

let cached: { at: number; list: SitemapProject[] } | null = null;
let inFlight: Promise<SitemapProject[]> | null = null;

async function fetchPage(page: number): Promise<{ items: SitemapProject[]; total: number } | null> {
  try {
    const res = await fetch(toInternalApiUrl(`${API_ENDPOINTS.projects.search}?sortBy=newest&page=${page}&pageSize=${PAGE_SIZE}`), {
      headers: internalHeaders(),
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const data = (await res.json())?.data;
    const items: SitemapProject[] = (data?.items ?? [])
      .filter((p: SitemapProject) => p?.slug && isPathInSitemap("/new-projects", p.countryCode))
      .map((p: SitemapProject) => ({ slug: p.slug, cityName: p.cityName, stateName: p.stateName, countryCode: p.countryCode, updatedAt: p.updatedAt, status: p.status }));
    return { items, total: Number(data?.total ?? 0) };
  } catch {
    return null;
  }
}

async function loadAllProjects(): Promise<SitemapProject[]> {
  const first = await fetchPage(1);
  if (!first) return [];
  const pages = Math.min(MAX_PAGES, Math.ceil(first.total / PAGE_SIZE));
  const out = [...first.items];
  for (let start = 2; start <= pages; start += PARALLEL) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(PARALLEL, pages - start + 1) }, (_, i) => fetchPage(start + i)),
    );
    for (const r of batch) if (r) out.push(...r.items);
    if (batch.some((r) => !r)) break; // backend trouble: keep what we have
  }
  return out;
}

/**
 * Every live project (slug, city, state, status, updatedAt); never throws.
 * Held in memory for 6 hours and shared by all ~30 state files, so concurrent requests for
 * different files trigger one load, not one each (a cold sequential load took 60s and 502'd).
 */
export async function getAllProjectsForSitemap(): Promise<SitemapProject[]> {
  if (cached && Date.now() - cached.at < LIST_TTL_MS) return cached.list;
  inFlight ??= loadAllProjects()
    .then((list) => {
      if (list.length) cached = { at: Date.now(), list };
      return list.length ? list : (cached?.list ?? []);
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** "projects-bihar" → the projects that belong in that file. */
export function projectsForSitemap(key: string, all: SitemapProject[]): SitemapProject[] | null {
  if (key === "other") {
    const split = new Set(Object.values(PROJECT_SITEMAP_STATES).map((s) => s.toLowerCase()));
    return all.filter((p) => !split.has((p.stateName ?? "").toLowerCase()));
  }
  const state = PROJECT_SITEMAP_STATES[key];
  if (!state) return null;
  return all.filter((p) => (p.stateName ?? "").toLowerCase() === state.toLowerCase());
}
