/**
 * Locality reviews go live (indexed page, promos across the site) only when the review backend is deployed:
 * set NEXT_PUBLIC_LOCALITY_REVIEWS_LIVE=true. Until then /rate-your-area is a noindex preview and no promo shows.
 */
export const LOCALITY_REVIEWS_LIVE = process.env.NEXT_PUBLIC_LOCALITY_REVIEWS_LIVE === "true";
export const REVIEW_CREDITS = 100;
export const RATE_AREA_PATH = "/rate-your-area";

/** Link to the review form, pre-filled for a locality when known. */
export function rateAreaHref(params: { locality?: string | null; city?: string | null; source?: string } = {}) {
  const q = new URLSearchParams();
  if (params.locality) q.set("locality", params.locality);
  if (params.city) q.set("city", params.city);
  q.set("utm_source", "awasio");
  q.set("utm_medium", "promo");
  q.set("utm_campaign", params.source ? `rate_area_${params.source}` : "rate_area");
  return `${RATE_AREA_PATH}?${q}`;
}
