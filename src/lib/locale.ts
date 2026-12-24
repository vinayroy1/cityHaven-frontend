import { DEFAULT_COUNTRY, getCountry } from "@/config/countries";

/**
 * Locale for dates, times and plain counts on screens that are not tied to one listing's country
 * (dashboards, admin, credits, "posted on" dates). It is the default country's locale from the
 * registry (India: en-IN, "24 Dec 2026", "1,23,456"). Money and listing numbers use the listing's
 * own country instead (lib/money).
 */
export const DISPLAY_LOCALE = getCountry(DEFAULT_COUNTRY).locale;
