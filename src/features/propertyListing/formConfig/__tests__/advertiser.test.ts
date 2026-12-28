import type { PropertyListingFormValues } from "@/types/propertyListing.types";
import { mapApiToForm } from "../../apiToForm";
import { updatePayload } from "../../cleanAnswers";
import { mapFormToApiPayload } from "../../mapper";
import { initialPropertyListingFormValues as start } from "../../slice";
import { listingLayout } from "../layout";
import { listingSteps } from "../steps";
import { LICENCE_PATTERN } from "../steps/advertiser";
import { getRequiredFieldsForStep, isFieldFilled, wrongFormatFields } from "../validation";

const page = listingSteps[0];
const form = (countryCode: string, postedAs: string, advertiser = {}, listingType = "RENT") =>
  ({
    ...start,
    context: { ...start.context, postedAs, listingType, propertySubTypeSlug: listingType === "PG" ? "pg-bed" : "apartment" },
    location: { ...start.location, countryCode, cityName: "Ajman", locality: "Al Bustan" },
    advertiser: { ...start.advertiser, ...advertiser },
  }) as PropertyListingFormValues;
const required = (v: PropertyListingFormValues) => getRequiredFieldsForStep(page, v).map((f) => f.id).filter((id) => id.startsWith("advertiser."));

describe("permission to advertise (UAE)", () => {
  it.each(["RENT", "SELL", "PG"])("%s: agents give a licence, everyone else confirms", (type) => {
    expect(required(form("AE", "AGENT", {}, type))).toEqual(["advertiser.licenceNumber"]);
    for (const who of ["OWNER", "BUILDER"]) expect(required(form("AE", who, {}, type))).toEqual(["advertiser.confirmed"]);
  });

  it("shows the optional permit beside the required question, not under more details", () => {
    const v = form("AE", "OWNER");
    const layout = listingLayout(page, v);
    expect(layout.main.find((s) => s.id === "advertiser")?.fields.map((f) => f.id)).toContain("advertiser.permitNumber");
    expect(layout.rest.some((s) => s.id.startsWith("advertiser"))).toBe(false);
    expect(wrongFormatFields(page, v)).toEqual([]); // empty is fine
    expect(wrongFormatFields(page, form("AE", "OWNER", { permitNumber: "applied" })).map((f) => f.id)).toEqual(["advertiser.permitNumber"]);
  });

  it("asks nothing and sends nothing in other countries", () => {
    for (const cc of ["IN", "GB", "US", "SA"]) {
      const v = form(cc, "AGENT", { licenceNumber: "applied", permitNumber: "NA", confirmed: true });
      expect(required(v)).toEqual([]);
      expect(wrongFormatFields(page, v)).toEqual([]);
      expect(Object.keys(mapFormToApiPayload(v))).not.toEqual(expect.arrayContaining(["agentLicenceNumber"]));
      expect(mapFormToApiPayload(v)).not.toHaveProperty("advertiserConfirmed");
    }
  });

  it("an unticked confirmation counts as missing", () => {
    expect(isFieldFilled(form("AE", "OWNER"), "advertiser.confirmed")).toBe(false);
    expect(isFieldFilled(form("AE", "OWNER", { confirmed: true }), "advertiser.confirmed")).toBe(true);
  });

  it("saves, loads back, and clears the licence when an agent becomes the owner", () => {
    const agent = form("AE", "AGENT", { licenceNumber: " 12345 ", permitNumber: "7112" });
    const sent = mapFormToApiPayload(agent) as Record<string, unknown>;
    expect(sent).toMatchObject({ agentLicenceNumber: "12345", adPermitNumber: "7112" });
    const loaded = mapApiToForm({ ...sent, listingType: "RENT" });
    expect(loaded.advertiser).toMatchObject({ licenceNumber: "12345", permitNumber: "7112" });
    const owner = { ...agent, context: { ...agent.context, postedAs: "OWNER" }, advertiser: { ...agent.advertiser, confirmed: true as const } };
    expect(updatePayload(owner, agent)).toMatchObject({ agentLicenceNumber: null, adPermitNumber: "7112", advertiserConfirmed: true });
  });

  it("drafts saved before this existed still work", () => {
    const old = { ...form("AE", "OWNER"), advertiser: undefined } as PropertyListingFormValues;
    expect(() => mapFormToApiPayload(old)).not.toThrow();
    expect(required(old)).toEqual(["advertiser.confirmed"]);
  });

  it("accepts real numbers only", () => {
    for (const ok of ["12345", "BRN 54321", "CN-1234567", "2021/4567"]) expect(LICENCE_PATTERN.test(ok)).toBe(true);
    for (const bad of ["NA", "applied", "12", "  "]) expect(LICENCE_PATTERN.test(bad)).toBe(false);
  });
});
