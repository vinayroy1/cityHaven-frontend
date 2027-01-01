import type { PropertyListingFormValues } from "@/types/propertyListing.types";
import { withYearlyRent } from "@/lib/rentPeriod";
import { toResultCardProps } from "@/app/propertySearch/components/propertyCardAdapter";
import { withoutHiddenAnswers } from "../cleanAnswers";
import { evaluateCondition, preset } from "../formConfig/conditions";
import { suggestDescription } from "../formConfig/derive";
import { mapFormToApiPayload } from "../mapper";
import { initialPropertyListingFormValues as start } from "../slice";

const form = (countryCode: string, rentPeriod: string, listingType = "RENT") =>
  ({
    ...start,
    context: { ...start.context, listingType, resCom: "RESIDENTIAL", propertyTypeSlug: "residential", propertySubTypeSlug: "apartment" },
    location: { ...start.location, countryCode },
    pricing: { ...start.pricing, price: 60000, rentPeriod },
  }) as unknown as PropertyListingFormValues;
const sent = (v: PropertyListingFormValues) => (mapFormToApiPayload(withoutHiddenAnswers(v)) as { priceType?: string }).priceType;
const asked = (v: PropertyListingFormValues) => evaluateCondition(v as never, preset("asksRentPeriod"));

describe("yearly rent (UAE)", () => {
  it("is asked for rent in the UAE only", () => {
    expect(asked(form("AE", ""))).toBe(true);
    expect(asked(form("AE", "", "SELL"))).toBe(false);
    expect(asked(form("AE", "", "PG"))).toBe(false);
    expect(asked(form("IN", ""))).toBe(false);
  });

  it("is saved with the listing; elsewhere rent stays monthly and a sale has none", () => {
    expect(sent(form("AE", "ANNUALLY"))).toBe("ANNUALLY");
    expect(sent(form("AE", "MONTHLY"))).toBe("MONTHLY");
    expect(sent(form("IN", "ANNUALLY"))).toBe("MONTHLY");
    expect(sent(form("AE", "ANNUALLY", "SELL"))).toBeUndefined();
  });

  it("is shown as a yearly price", () => {
    const card = (priceType: string, listingType = "RENT") =>
      toResultCardProps({ id: 1, title: "Flat", price: 60000, currencyCode: "AED", listingType, priceType } as never).price;
    expect(card("ANNUALLY")).toBe("AED 60,000/year");
    expect(card("MONTHLY")).toBe("AED 60,000/month");
    expect(withYearlyRent("AED 60,000", { listingType: "SELL", priceType: "ANNUALLY" })).toBe("AED 60,000");
    expect(suggestDescription(form("AE", "ANNUALLY"))).toContain("AED 60,000 per year");
    expect(suggestDescription(form("AE", "MONTHLY"))).not.toContain("per year");
  });
});
