/**
 * Runs for EVERY country in the registry: adding a country (backend countryRegistry.ts, then
 * countries:sync) makes these checks run for it. India's exact output is pinned at the bottom.
 */
import { PROFILE_LIST, getCountry, isDefaultCountry } from "@/config/countries";
import {
  countryFromPriceText, formatMoney, formatMoneyShort, isValidPhone, moneyPrefix, parseAnyPhone,
  splitStoredMobile, telHref, toStoredMobile,
} from "@/lib/money";
import { CURRENCY_TOKEN, currencyLabel } from "@/features/propertyListing/formConfig/labels";
import { listingSteps } from "@/features/propertyListing/formConfig/steps";
import { suggestDescription } from "@/features/propertyListing/formConfig/derive";
import { getBrokerageDisplay } from "@/lib/propertyListing/formatBrokerage";
import { formatCr } from "@/features/construction/options";
import { countryPrefixPath, countryOfKey } from "@/app/nearby/_views/prefix";

const currencyLabels = listingSteps
  .flatMap((s) => (s.sections ?? []).flatMap((x) => x.fields.map((f) => f.label)))
  .filter((l) => l.includes(CURRENCY_TOKEN));

const listing = (countryCode: string) =>
  ({
    context: { listingType: "SELL", propertySubTypeSlug: "flat", resCom: "RESIDENTIAL" },
    location: { countryCode, cityName: getCountry(countryCode).defaultCity, locality: "Central" },
    details: { bedrooms: 2, bathrooms: 2, carpetArea: 1200, carpetAreaUnit: "sqft" },
    pricing: { price: 12500000 },
    amenities: { furnishing: "SEMI_FURNISHED" },
  }) as never;

const digits = (s: string) => s.replace(/\s/g, "");

describe.each(PROFILE_LIST.map((p) => [p.code, p] as const))("%s", (code, p) => {
  const sym = p.money.symbol;
  const notRupee = p.money.currency !== "INR";

  test("money: full and short amounts carry the country's symbol", () => {
    expect(formatMoney(1234567, code).startsWith(moneyPrefix(code))).toBe(true);
    const short = formatMoneyShort(12500000, code);
    expect(short.startsWith(moneyPrefix(code))).toBe(true);
    expect(short).toMatch(p.money.bigNumbers === "lakh" ? / Cr$/ : / M$/);
    if (notRupee) expect(formatMoney(1234567, code)).not.toContain("₹");
    // Reading the currency back from a formatted price gives a country with the same symbol.
    expect(getCountry(countryFromPriceText(formatMoney(5000, code))).currencySymbol).toBe(sym);
  });

  test("phone: example number is valid, stored and dialled in its own country", () => {
    expect(isValidPhone(p.phone.example, code)).toBe(true);
    expect(parseAnyPhone(`${p.phone.code} ${p.phone.example}`)?.countryCode).toBe(code);
    const stored = toStoredMobile(p.phone.example, code);
    expect(stored).toBe(isDefaultCountry(code) ? digits(p.phone.example) : `${p.phone.code}${digits(p.phone.example)}`);
    expect(splitStoredMobile(stored).countryCode).toBe(code);
    expect(telHref(stored)).toBe(`tel:${p.phone.code}${digits(p.phone.example)}`);
  });

  test("listing form: every price label shows this country's symbol", () => {
    // Sanity floor: the form has several price fields (9 after the sale-form trim on 2026-12-26).
    expect(currencyLabels.length).toBeGreaterThan(5);
    for (const l of currencyLabels) {
      const shown = currencyLabel(l, code);
      expect(shown).not.toContain(CURRENCY_TOKEN);
      expect(shown).toContain(sym);
    }
  });

  test("listing description and brokerage use this country's currency", () => {
    const text = suggestDescription(listing(code));
    expect(text).toContain(sym);
    if (notRupee) expect(text).not.toContain("₹");
    expect(getBrokerageDisplay(25000, "FIXED", true, code).amountFormatted?.startsWith(moneyPrefix(code))).toBe(true);
  });

  test("construction contract values and /nearby URLs", () => {
    expect(formatCr(120, code).startsWith(moneyPrefix(code))).toBe(true);
    const prefix = countryPrefixPath(code);
    expect(prefix).toBe(isDefaultCountry(code) ? "" : `${p.seo.urlPrefix}/`);
    expect(countryOfKey(`${prefix}somewhere`)).toBe(code);
  });
});

describe("India: exact output is pinned", () => {
  test("money, labels, phone, description", () => {
    expect(formatMoney(1234567, "IN")).toBe("₹12,34,567");
    expect(formatMoneyShort(12500000, "IN")).toBe("₹1.25 Cr");
    expect(formatMoneyShort(4500000, "IN", { decimals: "trim" })).toBe("₹45 L");
    expect(currencyLabel("Monthly rent ({currency})", "IN")).toBe("Monthly rent (₹)");
    expect(toStoredMobile("98765 43210", "IN")).toBe("9876543210");
    expect(telHref("9876543210")).toBe("tel:+919876543210");
    expect(formatCr(120, "IN")).toBe("₹120 Cr");
    expect(formatCr(0.5, "IN")).toBe("₹50 L");
    expect(getBrokerageDisplay(25000, "FIXED", true).amountFormatted).toBe("₹25,000");
    expect(suggestDescription(listing("IN"))).toContain("₹ 1.25 Cr");
  });
});
