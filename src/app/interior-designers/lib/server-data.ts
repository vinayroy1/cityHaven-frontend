import { withCdnImages } from "@/config/cdn";
import { cache } from "react";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { toInternalApiUrl } from "@/lib/api/internalApi";
import type { InteriorProfile, InteriorSearchResponse } from "@/types/interior.types";

/** Revalidate public interior pages every minute (ISR). */
export const INTERIOR_REVALIDATE_SECONDS = 60;

/** null = not found (404). Any other failure throws (see below). */
async function getJson<T>(endpoint: string): Promise<T | null> {
  try {
    const res = await fetch(toInternalApiUrl(endpoint), {
      next: { revalidate: INTERIOR_REVALIDATE_SECONDS, tags: ["interiors"] },
      headers: { Accept: "application/json" },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`interiors API ${res.status}`);
    const body = (await res.json()) as { data?: T };
    // Photos via the CDN (img.awasio.com), not the slow r2.dev host stored in the DB.
    return body?.data != null ? withCdnImages(body.data) : null;
  } catch (err) {
    // `next build` has no backend: render an empty shell and let ISR fill it on the first request.
    if (process.env.NEXT_PHASE === "phase-production-build") return null;
    // Otherwise throw so ISR keeps the last good copy. Returning null here would cache a designer's
    // profile URL as an empty "area" page whenever the API blipped.
    throw err;
  }
}

/** Public profile detail, deduped between generateMetadata and the page render. */
export const fetchInteriorProfile = cache((slug: string) =>
  getJson<InteriorProfile>(API_ENDPOINTS.interiors.detail(encodeURIComponent(slug))),
);

/** First page of the directory for a city, or all of India when city is "" (the default view). */
export const fetchInteriorDirectory = cache((city: string, locality?: string | null) => {
  const qs = new URLSearchParams({ limit: "12" });
  if (city) qs.set("city", city);
  else qs.set("countryCode", "IN");
  if (city && locality) qs.set("locality", locality);
  return getJson<InteriorSearchResponse>(`${API_ENDPOINTS.interiors.search}?${qs}`);
});
