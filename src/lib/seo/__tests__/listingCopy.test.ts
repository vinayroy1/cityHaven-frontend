import { LISTING_SEO, type ListingSeoKey } from "@/constants/listingSeo";
import { COUNTRY_LIST, DEFAULT_COUNTRY } from "@/config/countries";
import { listingCopy } from "../listingCopy";

const keys = Object.keys(LISTING_SEO) as ListingSeoKey[];
const foreign = COUNTRY_LIST.filter((c) => c.code !== DEFAULT_COUNTRY).map((c) => c.name);
const HINDI = /[\u0900-\u097F]|\b(kaise|kare|karein|chahiye|daalein|seedhe|kiraye|bechna|bechni)\b/i;

describe("Hindi copy on listing pages", () => {
  it("is left as it is on India's pages and the main page", () => {
    for (const k of keys) {
      expect(listingCopy(k)).toBe(LISTING_SEO[k]);
      expect(listingCopy(k, "India")).toBe(LISTING_SEO[k]);
    }
  });

  it("is on no page of another country", () => {
    expect(foreign.length).toBeGreaterThan(5);
    for (const country of foreign)
      for (const k of keys) {
        expect(JSON.stringify(listingCopy(k, country))).not.toMatch(HINDI);
      }
  });

  it("leaves those pages their English copy", () => {
    for (const k of keys) {
      const s = listingCopy(k, "UAE");
      expect(s.faqs.length).toBeGreaterThanOrEqual(2);
      expect(s.keywords.length).toBeGreaterThanOrEqual(5);
      expect(s.description.length).toBeGreaterThan(60);
      expect(s.h1).toBe(LISTING_SEO[k].h1);
    }
  });
});
