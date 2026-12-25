"use client";

// Shows its children only when the site country offers the page `href` points to (features in the
// country registry, pages in config/featurePages). The server renders India's page in full (crawlers
// and the cache see one version); the browser drops what the visitor's country doesn't offer.

import type { ReactNode } from "react";
import { isPathOn } from "@/config/featurePages";
import { useCountryCode } from "@/lib/country/useCountry";

export function ForCountry({ href, children }: { href: string; children: ReactNode }) {
  const cc = useCountryCode();
  return isPathOn(href, cc) ? <>{children}</> : null;
}

/** The site country, for filtering link lists in client components: linksFor(items, (i) => i.href, cc). */
export { useCountryCode as useSiteCountry } from "@/lib/country/useCountry";
