import { pgLegacyFlags, pgLegacyToForm } from "../pgRoomFeatures";
import type { PropertyListingFormValues } from "@/types/propertyListing.types";

const pg = (details: object, amenities: object = {}) =>
  ({ context: { listingType: "PG" }, details, amenities } as unknown as PropertyListingFormValues);

describe("PG room features", () => {
  it("turns an old listing's toggles into the chips that replaced them", () => {
    const v = pgLegacyToForm(pg({ hasStudyTable: true, acAvailable: true, attachedBalcony: true, hasRoWater: true, hasPowerBackup: true }));
    expect(v.amenities.furnishingDetails).toMatchObject({ studyTable: 1, ac: 1, balcony: 1 });
    expect(v.amenities.amenityIds).toEqual(expect.arrayContaining(["water-purifier", "full-power-backup"]));
    expect(pgLegacyFlags(v)).toEqual({ hasStudyTable: true, acAvailable: true, attachedBalcony: true, hasRoWater: true, hasPowerBackup: true });
  });

  it("keeps a power backup answer already given", () => {
    const v = pgLegacyToForm(pg({ hasPowerBackup: true }, { amenityIds: ["partial-power-backup"] }));
    expect(v.amenities.amenityIds).toEqual(["partial-power-backup"]);
  });

  it("saves the old fields from the chips, so unticking a chip clears them", () => {
    expect(pgLegacyFlags(pg({ hasRoWater: true }, { furnishingDetails: { cooler: 1 }, amenityIds: ["no-power-backup"] }))).toEqual({
      hasStudyTable: false, acAvailable: true, attachedBalcony: false, hasRoWater: false, hasPowerBackup: false,
    });
  });

  it("leaves other listings alone", () => {
    const v = pg({ hasStudyTable: true });
    (v.context as { listingType: string }).listingType = "RENT";
    expect(pgLegacyToForm(v)).toBe(v);
  });
});
