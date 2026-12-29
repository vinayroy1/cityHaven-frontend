import { DEFAULT_COUNTRY, getCountry, isCountryCode, type CountryCode } from "@/config/countries";

/**
 * Portal-wide selected country.
 *
 * Priority: manual choice > saved profile > the open page's own country > browser/IP location > India.
 * Stored in a cookie (readable by the server later) and mirrored in memory; client components
 * read it through useCountry(). India is the server snapshot, so Indian visitors see no change at all.
 */

const COOKIE = "awasio_country";
const SOURCE_COOKIE = "awasio_country_src"; // "manual" | "profile" | "auto"
export const EVENT = "awasio-country-change";
const ONE_YEAR = 60 * 60 * 24 * 365;

export type CountrySource = "manual" | "profile" | "auto";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

let current: CountryCode | null = null;
/** Country of the open page (a US city's listing page). Never saved: it ends when the page closes. */
let pageCountry: { code: CountryCode } | null = null;

export function getSelectedCountry(): CountryCode {
  return pageCountry?.code ?? visitorCountry();
}

/** The visitor's own country, whatever page is open. */
function visitorCountry(): CountryCode {
  if (current) return current;
  const v = readCookie(COOKIE)?.toUpperCase();
  current = isCountryCode(v) ? v : DEFAULT_COUNTRY;
  return current;
}

export function getCountrySource(): CountrySource | null {
  const v = readCookie(SOURCE_COOKIE);
  return v === "manual" || v === "profile" || v === "auto" ? v : null;
}

/** Has the visitor (or their profile) already decided? Auto-detection must not override that. */
export function hasCountryDecision(): boolean {
  const s = getCountrySource();
  return s === "manual" || s === "profile";
}

const announce = (code: CountryCode) => window.dispatchEvent(new CustomEvent(EVENT, { detail: code }));

/**
 * Show a page's own country while it is open, unless the visitor or their account already decided one.
 * Returns the function that ends it.
 */
export function showPageCountry(code: string): () => void {
  const next = code?.toUpperCase();
  if (typeof document === "undefined" || !isCountryCode(next) || hasCountryDecision()) return () => {};
  const mine = { code: next };
  const before = getSelectedCountry();
  pageCountry = mine;
  if (before !== next) announce(next);
  return () => {
    if (pageCountry !== mine) return; // already replaced by a pick, the account, or another page
    pageCountry = null;
    const after = getSelectedCountry();
    if (after !== next) announce(after);
  };
}

const RANK: Record<CountrySource, number> = { auto: 1, profile: 2, manual: 3 };

/**
 * Set the portal country. Lower-priority sources never override higher ones
 * (auto-detect can't undo a manual pick). Returns true when the country changed.
 */
export function setSelectedCountry(code: string, source: CountrySource): boolean {
  if (typeof document === "undefined" || !isCountryCode(code?.toUpperCase())) return false;
  const next = code.toUpperCase() as CountryCode;
  const prevSource = getCountrySource();
  if (prevSource && RANK[source] < RANK[prevSource]) return false;

  const shownBefore = getSelectedCountry();
  const prev = visitorCountry();
  // A pick or the account's country beats the page's; a location guess doesn't.
  if (source !== "auto") pageCountry = null;
  writeCookie(COOKIE, next);
  writeCookie(SOURCE_COOKIE, source);
  current = next;
  if (prev !== next) {
    // The saved home city belongs to the old country — drop it so pages fall back to the new capital.
    try {
      localStorage.removeItem("awasio.home.city");
      localStorage.removeItem("awasio.home.city.country");
    } catch {
      /* ignore */
    }
  }
  const shown = getSelectedCountry();
  if (shownBefore !== shown) announce(shown);
  return shownBefore !== shown;
}

// Re-export hooks from the client-only module so existing imports continue to work in Client Components
export { useCountry, useCountryCode } from "./useCountry";
