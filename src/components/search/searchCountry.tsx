"use client";

import React from "react";
import { DEFAULT_COUNTRY } from "@/config/countries";
import { useCountryCode } from "@/lib/country/useCountry";

type PageCity = { city: string; country: string };

const PageCityContext = React.createContext<PageCity | null>(null);

/**
 * Country of a city's results page: the URL's, else its listings', else India (whose URLs carry no
 * country code). Null without a city: the page then follows the site's country.
 */
export function cityPageCountry(city?: string | null, urlCountry?: string | null, listingsCountry?: string | null): string | null {
  if (!city) return null;
  return (urlCountry || listingsCountry || DEFAULT_COUNTRY).toUpperCase();
}

/** Tells the search bar and filters on a city's page which country that city is in. */
export function SearchCountryProvider({ city, country, children }: { city?: string | null; country: string | null; children: React.ReactNode }) {
  const value = React.useMemo(() => (city && country ? { city, country } : null), [city, country]);
  return <PageCityContext.Provider value={value}>{children}</PageCityContext.Provider>;
}

/**
 * Country whose currency, words and links the search controls use. On a city's page it is the city's:
 * a UK visitor looking at Gurugram filters in rupees. Elsewhere, and for a newly picked city (the picker
 * lists the site country's cities), it is the site's.
 */
export function useSearchCountry(city?: string | null): string {
  const site = useCountryCode();
  const page = React.useContext(PageCityContext);
  if (!page) return site;
  return !city || city.toLowerCase() === page.city.toLowerCase() ? page.country : site;
}
