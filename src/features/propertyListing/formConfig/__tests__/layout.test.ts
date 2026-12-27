import { PROPERTY_SUBTYPES } from "@/constants/backend-schema";
import type { PropertyListingFormValues } from "@/types/propertyListing.types";
import { mapFormToApiPayload } from "../../mapper";
import { initialPropertyListingFormValues } from "../../slice";
import { isAnswered, listingLayout } from "../layout";
import { listingSteps, basicDetailsStep, propertyProfileStep, pricingAmenitiesStep, mediaReviewStep } from "../steps";
import { isFieldShown, isSectionShown } from "../terms";
import type { FieldConfig, FormValues, SectionConfig } from "../types";

const page = listingSteps[0];
const form = (context: Record<string, unknown>, more: FormValues = {}): FormValues => ({
  ...initialPropertyListingFormValues,
  ...more,
  context: { ...initialPropertyListingFormValues.context, ...context },
});
const keyOf = (f: FieldConfig) => f.key ?? f.id;
const shown = (sections: (SectionConfig | null)[], v: FormValues) =>
  sections.flatMap((s) => (s && isSectionShown(s, v) ? s.fields.filter((f) => isFieldShown(f, v)).map(keyOf) : []));

const cases: [string, FormValues][] = PROPERTY_SUBTYPES.flatMap((s): [string, FormValues][] => {
  const types = s.propertyTypeSlug === "pg" ? ["PG"] : ["SELL", "RENT"];
  const resCom = s.propertyTypeSlug === "commercial" ? "COMMERCIAL" : "RESIDENTIAL";
  return types.map((listingType) => [
    `${listingType} ${s.slug}`,
    form(
      { listingType, resCom, propertySubTypeSlug: s.slug, postedAs: "AGENT" },
      { amenities: { ...initialPropertyListingFormValues.amenities, furnishing: "FULLY_FURNISHED" }, details: { ...initialPropertyListingFormValues.details, lift: true } },
    ),
  ]);
});
cases.push(["RENT co-working", form({ listingType: "RENT", resCom: "COMMERCIAL", propertySubTypeSlug: "office", propertySubCategorySlug: "co-working-office-space" })]);

const source = [basicDetailsStep, propertyProfileStep, pricingAmenitiesStep, mediaReviewStep].flatMap((s) => s.sections ?? []);

describe.each(cases)("%s", (_name, v) => {
  test.each([true, false])("every question is asked exactly once (guided: %s)", (guided) => {
    const l = listingLayout(page, v, { guided });
    const placed = shown([...l.first, ...l.main, l.about, l.key, l.photos, l.titleDesc, ...l.questions.map((q) => q.section), ...l.rest], v);
    expect([...placed].sort()).toEqual([...new Set(shown(source, v))].sort());
    if (!guided) expect(l.questions).toEqual([]);
  });

  test("a few optional ones up front, at most five one by one", () => {
    const l = listingLayout(page, v);
    expect(shown([l.about], v).length).toBeLessThanOrEqual(7);
    expect(shown([l.key], v).length).toBeLessThanOrEqual(8);
    // With no quick questions (e.g. a factory) the other details open straight away, so there must be some.
    expect(l.questions.length + l.rest.length).toBeGreaterThan(0);
    expect(l.questions.length).toBeLessThanOrEqual(5);
    expect(l.questions.every((q) => q.section.fields.every((f) => !f.required && !f.requiredWhen))).toBe(true);
  });
});

test("what a flat is asked", () => {
  const rent = listingLayout(page, form({ listingType: "RENT", propertySubTypeSlug: "apartment" }));
  expect(rent.key?.fields.map(keyOf)).toEqual(["pricing.deposit", "availability.availableFrom", "details.floorNumber", "details.totalFloors", "ui.parkingKinds"]);
  expect(rent.questions.map((q) => q.id)).toEqual(["lift", "furniture", "maintenance", "facing"]);
  const sale = listingLayout(page, form({ listingType: "SELL", propertySubTypeSlug: "apartment" }));
  expect(sale.key?.fields.map(keyOf)).toEqual(["availability.availabilityStatus", "details.floorNumber", "details.totalFloors", "details.ageOfProperty", "amenities.ownershipType", "ui.parkingKinds"]);
  expect(sale.questions.map((q) => q.id)).toEqual(["lift", "facing", "furniture", "maintenance"]);
});

test("sale: one construction status, up front, and it is the one that is saved", () => {
  for (const slug of ["apartment", "office", "retail", "storage", "industry", "hospitality"]) {
    const v = form({ listingType: "SELL", propertySubTypeSlug: slug, resCom: slug === "apartment" ? "RESIDENTIAL" : "COMMERCIAL" });
    v.availability = { ...initialPropertyListingFormValues.availability, availabilityStatus: "UNDER_CONSTRUCTION" };
    const l = listingLayout(page, v);
    expect(shown([l.key], v).slice(0, 2)).toEqual(["availability.availabilityStatus", "availability.possessionBy"]);
    // The property page and search read possessionStatus, so it has to agree.
    expect(mapFormToApiPayload(v as unknown as PropertyListingFormValues)).toMatchObject({
      availabilityStatus: "UNDER_CONSTRUCTION", possessionStatus: "UNDER_CONSTRUCTION", constructionDone: false,
    });
  }
  const labels = source.flatMap((s) => s.fields).filter((f) => f.label === "Construction status");
  expect(labels).toHaveLength(1);
});

test("what matters for each kind of place is on the page, not under Add more details", () => {
  const up = (listingType: string, slug: string, cat = "") => {
    const v = form({ listingType, resCom: slug.startsWith("plot-land-res") ? "RESIDENTIAL" : "COMMERCIAL", propertySubTypeSlug: slug, propertySubCategorySlug: cat });
    const l = listingLayout(page, v);
    return shown([l.about, l.key], v);
  };
  const has = (ids: string[]) => expect.arrayContaining(ids);
  for (const t of ["SELL", "RENT"]) {
    expect(up(t, "office", "ready-to-move-office-space")).toEqual(
      has(["details.cabins", "details.meetingRooms", "details.minNoOfSeats", "details.maxNoOfSeats", "details.workstations", "ui.officeFacilities", "amenities.pantryType", "details.floorNumber", "ui.parkingKinds"]),
    );
    expect(up(t, "retail", "commercial-shops")).toEqual(has(["details.shopFacadeSize", "details.entranceWidth", "details.washRoomAvailable", "details.suitableForBussinessType"]));
    expect(up(t, "plot-land-com")).toEqual(has(["details.plotLength", "details.plotBreadth", "details.widthOfFacingRoad", "amenities.boundaryWall"]));
    for (const slug of ["storage", "industry"]) expect(up(t, slug)).toEqual(has(["amenities.fireNoc", "amenities.fireSafety"]));
    expect(up(t, "hospitality")).toEqual(has(["details.totalRooms", "details.qualityRating", "amenities.fireNoc"]));
  }
  for (const slug of ["office", "retail", "storage", "industry", "hospitality"]) expect(up("RENT", slug)).toEqual(has(["pricing.deposit", "availability.availableFrom"]));
  expect(up("RENT", "plot-land-com")).toContain("pricing.deposit");
});

test("ownership is up front for every sale, and not for rent", () => {
  for (const [name, v] of cases) {
    const up = shown([listingLayout(page, v).key], v).includes("amenities.ownershipType");
    expect([name, up]).toEqual([name, name.startsWith("SELL")]);
  }
});

test("ownership starts empty and is only saved when picked", () => {
  const save = (v: FormValues) => mapFormToApiPayload(v as unknown as PropertyListingFormValues).ownershipType;
  const v = form({ listingType: "SELL", propertySubTypeSlug: "apartment" });
  expect(save(v)).toBeUndefined();
  expect(save({ ...v, amenities: { ...initialPropertyListingFormValues.amenities, ownershipType: "LEASEHOLD" } })).toBe("LEASEHOLD");
});

test("balconies sit with bedrooms and bathrooms, still optional", () => {
  const l = listingLayout(page, form({ listingType: "RENT", propertySubTypeSlug: "apartment" }));
  const config = l.main.find((s) => s.id === "config")!;
  expect(config.fields.map(keyOf)).toEqual(["details.bedrooms", "details.bathrooms", "details.balconies"]);
  expect(config.fields[2].required || config.fields[2].requiredWhen).toBeFalsy();
});

test("amenities lead the details that open after the questions", () => {
  for (const propertySubTypeSlug of ["apartment", "independent-house-villa", "plot-land-res"]) {
    const l = listingLayout(page, form({ listingType: "SELL", propertySubTypeSlug }));
    expect(l.rest[0].title).toBe("Amenities & features");
  }
});

test("nothing optional before a property type is picked", () => {
  const l = listingLayout(page, form({ listingType: "RENT", propertySubTypeSlug: "" }));
  expect(l.key).toBeNull();
  expect(l.questions).toEqual([]);
});

test("values the form starts with don't count as answers", () => {
  const field = (id: string) => (page.sections ?? []).flatMap((s) => s.fields).find((f) => f.id === id)!;
  const v = form({ listingType: "PG" });
  expect(isAnswered(field("details.gateClosingTime"), v)).toBe(false);
  expect(isAnswered(field("details.lift"), v)).toBe(false);
  expect(isAnswered(field("ui.parkingKinds"), v)).toBe(false);
  expect(isAnswered(field("ui.parkingKinds"), { ...v, amenities: { ...v.amenities, publicParking: true } })).toBe(true);
  expect(isAnswered(field("details.gateClosingTime"), { ...v, details: { ...v.details, gateClosingTime: "10:00_PM" } })).toBe(true);
});
