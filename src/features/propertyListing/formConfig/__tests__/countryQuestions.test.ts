// Country settings that leave questions out ("field=…", "section=…", "<fieldId>=<option>").
import { PROFILE_LIST } from "@/config/countries";
import { listingSteps } from "../steps";
import { isFieldShown, isSectionShown, localizeField, localText } from "../terms";
import type { FieldConfig, FormValues, SectionConfig } from "../types";

const sections: SectionConfig[] = listingSteps.flatMap((s) => s.sections ?? []);
const fields: FieldConfig[] = sections.flatMap((s) => s.fields);
const field = (key: string) => {
  const f = fields.find((x) => (x.key ?? x.id) === key);
  if (!f) throw new Error(`no field ${key}`);
  return f;
};
const v = (countryCode: string, extra: Record<string, unknown> = {}) => ({ location: { countryCode }, ...extra }) as unknown as FormValues;

describe("country questions", () => {
  it("every hidden key in every country names a real question, section or option", () => {
    const fieldKeys = new Set(fields.map((f) => f.key ?? f.id));
    const sectionIds = new Set(sections.map((s) => s.id));
    const optionKeys = new Set(fields.flatMap((f) => (f.options ?? []).map((o) => `${f.id}=${String(o.value)}`)));
    const unknown: string[] = [];
    for (const p of PROFILE_LIST) {
      for (const h of p.listing.hidden) {
        if (h.startsWith("search=")) continue; // checked in countrySearchFilters.test.ts
        const ok = h.startsWith("field=") ? fieldKeys.has(h.slice(6)) : h.startsWith("section=") ? sectionIds.has(h.slice(8)) : optionKeys.has(h);
        if (!ok) unknown.push(`${p.code}: ${h}`);
      }
    }
    expect(unknown).toEqual([]);
  });

  it("India asks every question; the US leaves out the India-only ones", () => {
    for (const key of ["amenities.approvedBy", "details.propertyFacing", "amenities.powerBackup", "pricing.taxAndGovtExcluded", "details.kitchenType"]) {
      expect(countryHides(field(key), "IN")).toBe(false);
      expect(countryHides(field(key), "US")).toBe(true);
    }
    // Asked everywhere
    expect(countryHides(field("details.bathrooms"), "US")).toBe(false);
  });

  it("Indian authorities (DDA, MCD, NDMC, RERA) are asked only in India", () => {
    for (const p of PROFILE_LIST) expect([p.code, countryHides(field("amenities.approvedBy"), p.code)]).toEqual([p.code, p.code !== "IN"]);
  });

  it("Pooja / servant room, carpet area and PG wording are Indian only", () => {
    for (const p of PROFILE_LIST) {
      const shown = [
        ...(localizeField(field("details.otherRooms"), p.code).options ?? []).map((o) => o.label),
        localText("Carpet area", p.code),
        localText("PG / Hostel / Lodge Accommodation Details", p.code),
      ].join(" | ");
      expect([p.code, /Pooja|Servant|Carpet|\bPG\b/.test(shown)]).toEqual([p.code, p.code === "IN"]);
    }
  });

  it("keeps a question that already has an answer, so editing never loses it", () => {
    expect(isFieldShown({ ...field("amenities.approvedBy"), visibleWhen: undefined }, v("US", { amenities: { approvedBy: { DDA: true } } }))).toBe(true);
    // Amenity groups share one list: only the group's own options count.
    const power = { ...field("amenities.powerBackup"), visibleWhen: undefined };
    expect(isFieldShown(power, v("US", { amenities: { amenityIds: ["swimming-pool"] } }))).toBe(false);
    expect(isFieldShown(power, v("US", { amenities: { amenityIds: ["full-power-backup"] } }))).toBe(true);
  });

  it("an untouched yes/no question (false) is not an answer", () => {
    const gst = { ...field("pricing.taxAndGovtExcluded"), visibleWhen: undefined };
    expect(isFieldShown(gst, v("US", { pricing: { taxAndGovtExcluded: false } }))).toBe(false);
    expect(isFieldShown(gst, v("US", { pricing: { taxAndGovtExcluded: true } }))).toBe(true);
  });

  it("drops India-only options for the US but keeps a saved one", () => {
    const rooms = field("details.otherRooms");
    const values = (f: FieldConfig) => (f.options ?? []).map((o) => o.value);
    expect(values(localizeField(rooms, "IN"))).toContain("POOJA_ROOM");
    expect(values(localizeField(rooms, "US"))).not.toContain("POOJA_ROOM");
    expect(values(localizeField(rooms, "US", { POOJA_ROOM: true }))).toContain("POOJA_ROOM");
    const flooring = field("amenities.flooring");
    expect(values(localizeField(flooring, "US", ["mosaic-flooring"]))).toContain("mosaic-flooring");
  });

  it("US wording; India unchanged", () => {
    expect(localText("Maintenance ({currency})", "US")).toBe("HOA fee ({currency})");
    expect(localText("Brokerage details", "US")).toBe("Agent commission");
    expect(localText("Maintenance ({currency})", "IN")).toBe("Maintenance ({currency})");
    const sub = field("context.propertySubTypeSlug");
    const label = (cc: string) => localizeField(sub, cc).options?.find((o) => o.value === "independent-house-villa")?.label;
    expect(label("US")).toBe("Single-family home");
    expect(label("NZ")).toBe("House / Villa");
  });

  it("a section can be left out by id", () => {
    const s = sections[0];
    expect(isSectionShown({ ...s, visibleWhen: undefined }, v("US"))).toBe(true);
  });
});

function countryHides(f: FieldConfig, cc: string) {
  return !isFieldShown({ ...f, visibleWhen: undefined }, v(cc));
}
