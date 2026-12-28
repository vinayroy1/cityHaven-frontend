import { PROFILE_LIST, getCountryProfile } from "@/config/countries";
import { PROPERTY_SUBTYPES, PROPERTY_TYPES } from "@/constants/backend-schema";
import { propertySubTypes } from "@/app/propertySearch/data";
import { BHK_OPTIONS, FLATMATE_BHK_OPTIONS, filterSectionsFor } from "@/components/search/searchConfig";
import { amenityOptions } from "@/features/propertyListing/constants";
import { bedLabel, displayWord } from "@/lib/countryWords";
import { TYPE_INFO as areaTypes } from "@/components/propertyListing/AreaPicker";
import { otherRoomsOptions } from "../options";
import { listingSteps } from "../steps";
import { localizeField, localText, localTypeName, term } from "../terms";
import { deriveConfiguration, suggestTitle } from "../derive";
import { initialPropertyListingFormValues } from "@/features/propertyListing/slice";
import type { FieldConfig } from "../types";
import type { PropertyListingFormValues } from "@/types/propertyListing.types";

/** Every field in the listing form config. */
function allFields(): FieldConfig[] {
  const out: FieldConfig[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    const o = node as Record<string, unknown>;
    if (typeof o.id === "string" && typeof o.type === "string" && typeof o.label === "string") out.push(o as unknown as FieldConfig);
    Object.values(o).forEach(walk);
  };
  walk(listingSteps);
  return out;
}
const fields = allFields();
const formTexts = new Set([
  ...fields.flatMap((f) => [f.label, f.placeholder, f.helpText].filter(Boolean) as string[]),
  // The area picker's choices and their explanations.
  ...Object.values(areaTypes).flatMap((a) => [a.name, a.tip]),
  // Section titles and descriptions are reworded too.
  ...listingSteps.flatMap((st) => st.sections ?? []).flatMap((sec) => [sec.title, sec.description].filter(Boolean) as string[]),
]);
const optionKeys = new Set(fields.flatMap((f) => (f.options ?? []).map((o) => `${f.id}=${String(o.value)}`)));
const typeSlugs = new Set<string>(PROPERTY_SUBTYPES.map((s) => s.slug));
/** Words shown outside the form: type names (schema + search), bedroom chips, filter titles. */
const shownLabels = new Set<string>([
  ...PROPERTY_SUBTYPES.map((s) => s.name),
  ...PROPERTY_TYPES.map((s) => s.name),
  ...propertySubTypes.map((s) => s.name),
  ...BHK_OPTIONS.map((o) => o.label),
  ...FLATMATE_BHK_OPTIONS.map((o) => o.label),
  "Bedrooms (BHK)",
  "1RK",
  // Search filter options and amenity names
  ...(["BUY", "RENT", "PG", "FLATMATE", "COMMERCIAL", "PLOT"] as const).flatMap((i) =>
    filterSectionsFor(i).flatMap((sec) => [sec.title, ...((sec as { options?: { label: string }[] }).options ?? []).map((o) => o.label)]),
  ),
  ...amenityOptions.map((a) => a.label),
  // Property page row labels (app/properties/[id]/page.tsx)
  // Search page headings (app/propertySearch/SearchPageClient.tsx)
  "Flats, Houses & Builder Floors for Sale", "Flats & Houses for Rent", "PG & Co-Living Spaces", "Flatmates & Shared Homes", "Plots & Land",
  "Maintenance", "Maintenance period", "Lift", "Possession by", "Built-up area", "Plot area", "Brokerage", "Carpet area", "Room / Carpet area",
  ...otherRoomsOptions.map((o) => o.label),
]);

const sample = (countryCode: string, patch: Partial<PropertyListingFormValues["details"]> = {}, slug = "apartment") =>
  ({
    ...initialPropertyListingFormValues,
    context: { ...initialPropertyListingFormValues.context, listingType: "RENT", resCom: "RESIDENTIAL", propertySubTypeSlug: slug },
    details: { ...initialPropertyListingFormValues.details, bedrooms: 3, ...patch },
    location: { ...initialPropertyListingFormValues.location, countryCode, cityName: "Springfield", locality: "Downtown" },
  }) as PropertyListingFormValues;

describe("India reads exactly as the form is written", () => {
  it("has no wording overrides", () => {
    const w = getCountryProfile("IN").listing;
    expect(w.preset).toBe("local");
    expect(w.text).toEqual({});
    expect(w.hidden).toEqual([]);
  });
  it("leaves every field untouched", () => {
    for (const f of fields) expect(localizeField(f, "IN")).toBe(f);
  });
  it("keeps BHK titles", () => {
    expect(deriveConfiguration(sample("IN"))).toBe("3 BHK");
    expect(suggestTitle(sample("IN"))).toContain("3 BHK");
    expect(localTypeName("storage", "IN", "Warehouse / Godown")).toBe("Warehouse / Godown");
    expect(term("bedroomUnit", "IN", "BHK")).toBe("BHK");
  });
  it("search, cards and detail pages keep every Indian word", () => {
    for (const l of shownLabels) expect(displayWord(l, "IN")).toBe(l);
    expect(bedLabel(3, "IN")).toBe("3 BHK");
    expect(bedLabel(6, "IN", true)).toBe("6+ BHK");
  });
});

describe.each(PROFILE_LIST.map((p) => [p.code, p] as const))("%s listing wording", (code, profile) => {
  const { text, hidden } = profile.listing;
  it("every key points at real form text, a real option or a real property type", () => {
    for (const key of Object.keys(text)) {
      if (key.startsWith("name=")) expect(typeSlugs).toContain(key.slice(5));
      else if (key.startsWith("label=")) expect(shownLabels).toContain(key.slice(6));
      else if (key.startsWith("term.")) expect(key).toMatch(/^term\.\w+$/);
      else if (/^[\w.]+=/.test(key)) expect(optionKeys).toContain(key);
      else expect(formTexts).toContain(key);
    }
  });
  it("hidden options exist", () => {
    // Whole questions / sections ("field=", "section=") are checked in countryQuestions.test.ts.
    // field= / section= keys: countryQuestions.test.ts; search= keys: countrySearchFilters.test.ts.
    for (const key of hidden.filter((k) => !/^(field|section|search)=/.test(k))) expect(optionKeys).toContain(key);
  });
  it("no reworded text is empty", () => {
    for (const v of Object.values(text)) expect(v.trim()).not.toBe("");
  });
  if (profile.listing.preset === "international") {
    it("speaks international English", () => {
      expect(deriveConfiguration(sample(code))).toBe("3 Bed");
      expect(suggestTitle(sample(code))).not.toMatch(/BHK|Kothi|Godown/);
      expect(localText("Monthly rent (e.g. 25,000)", code)).not.toContain("25,000");
      expect(bedLabel(3, code)).toBe("3 Bed");
      for (const l of shownLabels) expect(displayWord(l, code)).not.toMatch(/\bBHK\b|Kothi|Godown|\b1 ?RK\b/);
    });
    it("a saved hidden choice stays visible when editing", () => {
      const f = fields.find((x) => x.id === "context.propertySubTypeSlug")!;
      const slugs = (v?: unknown) => (localizeField(f, code, v).options ?? []).map((o) => o.value);
      expect(slugs()).not.toContain("independent-builder-floor");
      expect(slugs("independent-builder-floor")).toContain("independent-builder-floor");
    });
  }
});
