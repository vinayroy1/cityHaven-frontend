import { mapApiToForm } from "../apiToForm";
import { updatePayload, withoutHiddenAnswers } from "../cleanAnswers";
import { predicates } from "../formConfig/conditions";
import { mapFormToApiPayload } from "../mapper";

const flat = {
  id: 7, title: "Flat", listingType: "SELL", resCom: "RESIDENTIAL", propertyTypeSlug: "residential", propertySubTypeSlug: "apartment",
  countryCode: "IN", cityName: "Pune", locality: "Baner", price: 5000000, carpetArea: 900, bedrooms: 3, bathrooms: 2, kitchenType: "MODULAR",
  totalTowers: 6, ageOfProperty: "ONE_TO_FIVE", ownershipType: "FREEHOLD", approvedBy: { RERA: true }, floorNumber: "FLOOR_3", totalFloors: 9,
};
const asShop = (f: ReturnType<typeof mapApiToForm>) => ({
  ...f, context: { ...f.context, resCom: "COMMERCIAL" as const, propertyTypeSlug: "commercial", propertySubTypeSlug: "retail", propertySubCategorySlug: "commercial-shops" },
});

test("a flat switched to a shop is posted without the flat's answers, and stays a shop", () => {
  const sent = mapFormToApiPayload(withoutHiddenAnswers(asShop(mapApiToForm(flat)))) as Record<string, unknown>;
  for (const key of ["bedrooms", "kitchenType", "totalTowers"]) expect(sent).not.toHaveProperty(key);
  expect(sent).toMatchObject({ resCom: "COMMERCIAL", propertySubTypeSlug: "retail", carpetArea: 900, price: 5000000, floorNumber: "FLOOR_3" });
});

test("nothing is dropped when the type wasn't switched", () => {
  const form = mapApiToForm(flat);
  expect(mapFormToApiPayload(withoutHiddenAnswers(form))).toEqual(mapFormToApiPayload(form));
});

test("an edit empties the answers that were removed and nothing else", () => {
  const original = mapApiToForm(flat);
  expect(Object.entries(updatePayload(original, original)).filter(([k, v]) => v === null && k !== "saleType")).toEqual([]);
  const edited = {
    ...original,
    details: { ...original.details, totalTowers: undefined, kitchenType: "", ageOfProperty: "" },
    location: { ...original.location, totalTowers: null },
    amenities: { ...original.amenities, approvedBy: {} },
  };
  expect(updatePayload(edited, original)).toMatchObject({ kitchenType: null, totalTowers: null, ageOfProperty: null, approvedBy: {}, bedrooms: 3, ownershipType: "FREEHOLD" });
  expect(updatePayload(asShop(original), original)).toMatchObject({ bedrooms: null, kitchenType: null, propertySubCategorySlug: "commercial-shops" });
});

describe("first sale or resale", () => {
  const sale = (ctx: Record<string, unknown>) => {
    const form = mapApiToForm(flat);
    return { ...form, context: { ...form.context, saleType: "NEW_BOOKING", ...ctx } } as ReturnType<typeof mapApiToForm>;
  };
  const posted = (ctx: Record<string, unknown>) => (mapFormToApiPayload(withoutHiddenAnswers(sale(ctx))) as Record<string, unknown>).saleType;

  it("is asked for everything sold except plots, whoever lists it, once the type is chosen", () => {
    for (const postedAs of ["OWNER", "AGENT", "BUILDER"]) expect(predicates.asksSaleType(sale({ postedAs }) as never)).toBe(true);
    for (const ctx of [{ propertySubTypeSlug: "plot-land-res" }, { propertySubTypeSlug: "plot-land-com" }, { propertySubTypeSlug: "" }, { listingType: "RENT" }])
      expect(predicates.asksSaleType(sale(ctx) as never)).toBe(false);
  });

  it("sends the answer, but not one left over from before the type became a plot", () => {
    expect(posted({})).toBe("NEW_BOOKING");
    expect(posted({ saleType: "RESALE" })).toBe("RESALE");
    expect(posted({ propertySubTypeSlug: "plot-land-res" }) ?? null).toBeNull();
  });

  it("editing a plot keeps the answer it was saved with", () => {
    const plot = sale({ propertySubTypeSlug: "plot-land-res" });
    expect(updatePayload(plot, plot).saleType).toBe("NEW_BOOKING");
  });
});
