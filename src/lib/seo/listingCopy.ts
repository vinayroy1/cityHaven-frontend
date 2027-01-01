// Search copy of a listing page for the country it is about. The Hindi copy (questions, guide sections,
// keywords, description sentences) is for India; pages of other countries get the English copy only.
import { LISTING_SEO, type ListingSeo, type ListingSeoKey } from "@/constants/listingSeo";
import { DEFAULT_COUNTRY } from "@/config/countries";
import { countryCodeFromName } from "@/lib/listingPlacePrefill";

const HINDI_SCRIPT = /[\u0900-\u097F]/;
/** Hindi search words typed in English letters ("flat kiraye par dena hai"). */
const HINDI_IN_ENGLISH_LETTERS =
  /\b(kaise|kare|hai|chahiye|kiraye|bechna|bechni|ke liye|free me|free mein|ghar|makan|dukan|kamra|zameen|thekedar|theka|banane|banwana|karwana|ka kaam|ki marketing)\b/i;

const isHindi = (text: string) => HINDI_SCRIPT.test(text);

/** Exported for the test. */
export function withoutHindi(s: ListingSeo): ListingSeo {
  return {
    ...s,
    description: isHindi(s.description)
      ? s.description.split(/(?<=[.।])\s+/).filter((x) => !isHindi(x)).join(" ")
      : s.description,
    keywords: s.keywords.filter((k) => !isHindi(k) && !HINDI_IN_ENGLISH_LETTERS.test(k)),
    faqs: s.faqs.filter((f) => !f.lang && !isHindi(f.q)),
    guides: s.guides?.filter((g) => g.lang !== "hi" && !isHindi(g.heading)),
  };
}

const english = new Map<ListingSeoKey, ListingSeo>();

/** Copy for a page about a place in `country` (name); no country = the main page, which is India's. */
export function listingCopy(key: ListingSeoKey, country?: string): ListingSeo {
  if (!country || countryCodeFromName(country) === DEFAULT_COUNTRY) return LISTING_SEO[key];
  let copy = english.get(key);
  if (!copy) english.set(key, (copy = withoutHindi(LISTING_SEO[key])));
  return copy;
}
