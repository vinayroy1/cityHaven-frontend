// PG room features used to be six separate toggles; four repeated questions the form already asks
// ("In the room" chips, RO water and power backup under "What's included"). The form now asks each
// once, and the old yes/no fields are still saved — worked out from the answers — so the detail
// page, search and older listings keep working.

import type { PropertyListingFormValues } from "@/types/propertyListing.types";

type Values = PropertyListingFormValues;
const POWER = ["full-power-backup", "partial-power-backup", "no-power-backup"];

/** Old listing → form: turn the legacy toggles into the chips that replaced them. */
export function pgLegacyToForm(values: Values): Values {
  if (values.context?.listingType !== "PG") return values;
  const d = values.details ?? ({} as Values["details"]);
  const room = { ...(values.amenities?.furnishingDetails ?? {}) } as Record<string, number>;
  const ids = [...(values.amenities?.amenityIds ?? [])];
  const set = (key: string) => { if (!room[key]) room[key] = 1; };
  if (d.hasStudyTable) set("studyTable");
  if (d.acAvailable && !room.cooler) set("ac");
  if (d.attachedBalcony) set("balcony");
  if (d.hasRoWater && !ids.includes("water-purifier")) ids.push("water-purifier");
  if (d.hasPowerBackup && !ids.some((x) => POWER.includes(String(x)))) ids.push("full-power-backup");
  return { ...values, amenities: { ...values.amenities, furnishingDetails: room, amenityIds: ids } };
}

/** Form → the legacy yes/no fields, so they always match what the form shows. */
export function pgLegacyFlags(values: Values) {
  const room = (values.amenities?.furnishingDetails ?? {}) as Record<string, number | undefined>;
  const ids = (values.amenities?.amenityIds ?? []).map(String);
  return {
    hasStudyTable: Number(room.studyTable) > 0,
    acAvailable: Number(room.ac) > 0 || Number(room.cooler) > 0,
    attachedBalcony: Number(room.balcony) > 0,
    hasRoWater: ids.includes("water-purifier"),
    hasPowerBackup: ids.includes("full-power-backup") || ids.includes("partial-power-backup"),
  };
}
