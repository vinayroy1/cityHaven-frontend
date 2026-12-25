import { COUNTRY_LIST, countryForCurrency, getCountry, type CountryConfig, DEFAULT_COUNTRY, isDefaultCountry } from "@/config/countries";

/**
 * Country-aware money/phone formatting. For INR these return exactly the strings
 * the app produced before (₹12,34,567 / ₹1.25 Cr / ₹45 L), so India is unchanged.
 */

type CurrencyInput = string | null | undefined;

/** Resolve a currency (ISO) or country code into its country config. */
export function moneyCountry(currencyOrCountry?: CurrencyInput): CountryConfig {
  const v = (currencyOrCountry || "").toUpperCase();
  return v.length === 2 ? getCountry(v) : countryForCurrency(v);
}

export function currencySymbol(currencyOrCountry?: CurrencyInput): string {
  return moneyCountry(currencyOrCountry).currencySymbol;
}

/** Symbol + space when the symbol is a word ("Rs. 5,000"), no space for glyphs ("₹5,000"). */
export function moneyPrefix(currencyOrCountry?: CurrencyInput): string {
  return prefix(moneyCountry(currencyOrCountry));
}

function prefix(c: CountryConfig): string {
  return /[a-z.]$/i.test(c.currencySymbol) ? `${c.currencySymbol} ` : c.currencySymbol;
}

/** Grouped number without symbol: 12,34,567 (lakh countries) or 1,234,567. */
export function formatNumber(value: number | string | null | undefined, currencyOrCountry?: CurrencyInput): string {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return "";
  return n.toLocaleString(moneyCountry(currencyOrCountry).locale, { maximumFractionDigits: 0 });
}

/** Full amount with symbol: ₹12,34,567 / Rs. 1,234,567 */
export function formatMoney(value: number | string | null | undefined, currencyOrCountry?: CurrencyInput): string {
  const num = formatNumber(value, currencyOrCountry);
  return num ? `${prefix(moneyCountry(currencyOrCountry))}${num}` : "";
}

export interface ShortMoneyOptions {
  /** "fixed" keeps 2 decimals unless round (₹1.20 Cr); "trim" drops trailing zeros (₹1.2 Cr). */
  decimals?: "fixed" | "trim";
  /** Unit words: "short" = L / Cr / K / M, "long" = Lakh / Crore / Million. */
  units?: "short" | "long";
}

/** Compact amount: ₹1.25 Cr, ₹45 L, Rs. 4.5 M — falls back to full amount below 1 lakh / 1 million. */
export function formatMoneyShort(
  value: number | string | null | undefined,
  currencyOrCountry?: CurrencyInput,
  opts: ShortMoneyOptions = {},
): string {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return "";
  const c = moneyCountry(currencyOrCountry);
  const long = opts.units === "long";
  const steps: Array<[number, string]> =
    c.bigNumbers === "lakh"
      ? [[1e7, long ? "Crore" : "Cr"], [1e5, long ? "Lakh" : "L"]]
      : [[1e9, long ? "Billion" : "B"], [1e6, long ? "Million" : "M"]];
  for (const [div, unit] of steps) {
    if (Math.abs(n) >= div) {
      const raw = n / div;
      const text =
        opts.decimals === "trim"
          ? raw.toFixed(2).replace(/\.?0+$/, "")
          : raw.toFixed(n % div ? 2 : 0);
      return `${prefix(c)}${text} ${unit}`;
    }
  }
  return formatMoney(n, currencyOrCountry);
}

/** Country whose currency symbol starts a formatted price ("AED 1.2 M" -> UAE); the default country otherwise. */
export function countryFromPriceText(text: string | null | undefined): string {
  const s = String(text || "").trim();
  const match = [...COUNTRY_LIST]
    .sort((a, b) => b.currencySymbol.length - a.currencySymbol.length)
    .find((c) => s.startsWith(c.currencySymbol));
  return match?.code ?? DEFAULT_COUNTRY;
}

/* ---------------- phone ---------------- */

/** Strip spaces, dashes, the country code and the trunk 0. Returns local digits. */
export function normalizeLocalPhone(raw: string | null | undefined, countryCode?: string | null): string {
  const c = getCountry(countryCode);
  let d = String(raw || "").replace(/[^\d+]/g, "");
  const cc = c.phoneCode.replace("+", "");
  if (d.startsWith("+")) d = d.slice(1).startsWith(cc) ? d.slice(1 + cc.length) : d.slice(1);
  else if (d.length > c.phoneDigits && d.startsWith(cc)) d = d.slice(cc.length);
  if (d.length === c.phoneDigits + 1 && d.startsWith("0")) d = d.slice(1);
  return d;
}

export function isValidPhone(raw: string | null | undefined, countryCode?: string | null): boolean {
  return getCountry(countryCode).phonePattern.test(normalizeLocalPhone(raw, countryCode));
}

/** E.164-ish: +9779801234567 */
export function toInternationalPhone(raw: string | null | undefined, countryCode?: string | null): string {
  const local = normalizeLocalPhone(raw, countryCode);
  return local ? `${getCountry(countryCode).phoneCode}${local}` : "";
}

/**
 * A mobile number typed in any common way, for any supported country (same rules as the backend's
 * parsePhone): "98765 43210" with or without the country code, "098765-43210", "+977 980-1234567". A bare number is tried as the
 * hint country first, then the default country. Returns null when it is not valid anywhere.
 */
export function parseAnyPhone(raw: string | null | undefined, hint?: string | null): { countryCode: string; local: string } | null {
  const s = String(raw || "").trim().replace(/(?!^\+)[^\d]/g, "");
  if (!s) return null;
  const intl = s.startsWith("+") ? s.slice(1) : s.startsWith("00") ? s.slice(2) : null;
  if (intl !== null) {
    const byCode = [...COUNTRY_LIST].sort((a, b) => b.phoneCode.length - a.phoneCode.length);
    for (const c of byCode) {
      const cc = c.phoneCode.replace("+", "");
      if (!intl.startsWith(cc)) continue;
      const rest = intl.slice(cc.length).replace(/^0/, "");
      if (c.phonePattern.test(rest)) return { countryCode: c.code, local: rest };
    }
    return null;
  }
  const order = [...new Set([hint ? getCountry(hint).code : null, DEFAULT_COUNTRY].filter(Boolean) as string[])];
  for (const code of order) {
    if (isValidPhone(s, code)) return { countryCode: code, local: normalizeLocalPhone(s, code) };
  }
  return null;
}

export const isValidAnyPhone = (raw: string | null | undefined, hint?: string | null) => parseAnyPhone(raw, hint) !== null;

/** "tel:" link for a number in any stored or typed form (bare 10 digits are the default country's). */
export function telHref(raw: string | null | undefined, hint?: string | null): string {
  const p = parseAnyPhone(raw, hint);
  return p ? `tel:${getCountry(p.countryCode).phoneCode}${p.local}` : `tel:${intlMobile(raw)}`;
}

/* ---------------- account mobile storage ----------------
 * India keeps the historical 10-digit format (existing accounts unchanged);
 * other countries are stored with their code, e.g. "+9779801234567", so they never clash with Indian numbers.
 */

/** Local digits + country -> the value saved in User.mobileNumber. "" when invalid. */
export function toStoredMobile(raw: string | null | undefined, countryCode?: string | null): string {
  const c = getCountry(countryCode);
  if (!isValidPhone(raw, c.code)) return "";
  const local = normalizeLocalPhone(raw, c.code);
  return isDefaultCountry(c.code) ? local : `${c.phoneCode}${local}`;
}

/** Stored mobile -> { country, local digits }. Bare 10 digits are Indian. */
/**
 * Longest matching phone code wins ("+977" before "+97…"). Countries that share a code (+1: US and Canada)
 * are told apart by their number pattern (area code); the first of them is used when none matches.
 */
function pickByCode(cands: CountryConfig[], digitsWithCode: string): CountryConfig | undefined {
  if (!cands.length) return undefined;
  const len = Math.max(...cands.map((c) => c.phoneCode.length));
  const top = cands.filter((c) => c.phoneCode.length === len);
  const rest = digitsWithCode.slice(len - 1);
  return top.find((c) => c.phonePattern.test(rest)) ?? top[0];
}

export function splitStoredMobile(stored: string | null | undefined): { countryCode: string; local: string } {
  const v = String(stored || "").replace(/[^\d+]/g, "");
  if (v.startsWith("+")) {
    const match = pickByCode(COUNTRY_LIST.filter((c) => v.startsWith(c.phoneCode)), v.slice(1));
    if (match) return { countryCode: match.code, local: v.slice(match.phoneCode.length) };
  }
  const bare = pickByCode(COUNTRY_LIST.filter((c) => !isDefaultCountry(c.code) && v.startsWith(c.phoneCode.replace("+", "")) && v.length > 10), v);
  if (bare) return { countryCode: bare.code, local: v.slice(bare.phoneCode.length - 1) };
  // Bare numbers are the default country's (India: 10 digits, optionally written with 91).
  const home = getCountry(DEFAULT_COUNTRY);
  const homeCode = home.phoneCode.replace("+", "");
  const local = v.replace(/^\+/, "").startsWith(homeCode) && v.replace(/^\+/, "").length === homeCode.length + home.phoneDigits ? v.replace(/^\+/, "").slice(homeCode.length) : v;
  return { countryCode: DEFAULT_COUNTRY, local };
}

/** "+91 9876543210" / "+977 9801234567" for display (India format unchanged). */
export function displayMobile(stored: string | null | undefined): string {
  if (!stored) return "";
  const { countryCode, local } = splitStoredMobile(stored);
  return `${getCountry(countryCode).phoneCode} ${local}`;
}

/** Stored mobile -> "+919876543210" / "+9779801234567" (for tel: links). "" when empty. */
export function intlMobile(stored: string | null | undefined): string {
  const v = String(stored || "").replace(/[^\d+]/g, "");
  if (!v) return "";
  if (v.startsWith("+")) return v;
  for (const c of COUNTRY_LIST) {
    const code = c.phoneCode.replace("+", "");
    if (!isDefaultCountry(c.code) && v.startsWith(code) && v.length > 10) {
      return `+${v}`;
    }
  }
  const home = getCountry(DEFAULT_COUNTRY);
  const local = v.slice(-home.phoneDigits);
  return v.length >= home.phoneDigits ? `${home.phoneCode}${local}` : v;
}

/** Digits for wa.me links: "919876543210". */
export const whatsappNumber = (stored: string | null | undefined) => intlMobile(stored).replace(/^\+/, "");
