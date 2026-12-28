"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { getCountry } from "@/config/countries";
import { setSelectedCountry } from "@/lib/country/countryStore";
import { useCountryCode } from "@/lib/country/useCountry";

/**
 * Landing on a country-prefixed URL (/…/ae/dubai) selects that country for the site,
 * unless the visitor (or their profile) already chose one: an "auto" pick never overrides those.
 */
export function useUrlCountry(countryCode?: string | null) {
  useEffect(() => {
    if (countryCode) setSelectedCountry(countryCode, "auto");
  }, [countryCode]);
}

const DISMISSED_KEY = "awasio:countryNoticeDismissed";

/**
 * Shown when the page's results are in another country than the site's selected one
 * (same notice as property search). `what` = "listings", "projects", "designers"…
 *
 * A floating bar in the signup bar's place, not a box above the results: the visitor's country is
 * known only after the page is shown, so a box would push the results down while they are being read.
 * While it shows, the signup bar waits and other floating buttons move up (see globals.css).
 */
export function CountryResultsBanner({ countryCode, what }: { countryCode?: string | null; what: string }) {
  const portal = useCountryCode();
  const code = countryCode ? getCountry(countryCode).code : null;
  const differs = Boolean(code) && code !== portal;
  const [shownFor, setShownFor] = useState<string | null>(null);

  // Wait a moment: a page in another country's URL often switches the site by itself right after loading.
  useEffect(() => {
    if (!differs) return;
    const timer = setTimeout(() => {
      let closed: string | null = null;
      try {
        closed = sessionStorage.getItem(DISMISSED_KEY);
      } catch {}
      if (closed !== code) setShownFor(code);
    }, 1000);
    return () => clearTimeout(timer);
  }, [differs, code]);

  if (!code || !differs || shownFor !== code) return null;
  const results = getCountry(code);
  return (
    <div
      data-country-notice
      role="status"
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-xl items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50/95 p-2 pl-3 text-xs text-sky-900 shadow-lg backdrop-blur-md lg:bottom-5 dark:border-sky-900 dark:bg-sky-950/95 dark:text-sky-200"
    >
      <span className="min-w-0 flex-1 leading-snug">
        {results.flag} These {what} are in {results.name}. Prices are in {results.currency}.
      </span>
      <button
        type="button"
        onClick={() => setSelectedCountry(results.code, "manual")}
        aria-label={`Switch site to ${results.name}`}
        className="shrink-0 whitespace-nowrap rounded-full bg-sky-700 px-3 py-2 font-semibold text-white hover:bg-sky-800"
      >
        Switch site
      </button>
      <button
        type="button"
        aria-label="Close"
        onClick={() => {
          setShownFor(null);
          try {
            sessionStorage.setItem(DISMISSED_KEY, results.code);
          } catch {}
        }}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sky-700 hover:bg-sky-100 dark:text-sky-300 dark:hover:bg-sky-900"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
