// Search filters a country leaves out ("search=<key>", "search=<key>=<value>" in its listing settings).
import { PROFILE_LIST } from "@/config/countries";
import { setSelectedCountry } from "@/lib/country/countryStore";
import { filterSectionsFor } from "../searchConfig";
import { displayWord } from "@/lib/countryWords";

const INTENTS = ["BUY", "RENT", "PG", "FLATMATE", "COMMERCIAL", "PLOT"] as const;
const inCountry = (cc: string) => {
  setSelectedCountry(cc, "manual");
  return INTENTS.flatMap((i) => filterSectionsFor(i));
};
const optionValues = (sections: ReturnType<typeof inCountry>, key: string) =>
  sections.filter((s) => s.key === key).flatMap((s) => ((s as { options?: { value: string }[] }).options ?? []).map((o) => o.value));

describe("country search filters", () => {
  it("every search= key in every country names a real filter or option", () => {
    const sections = inCountry("IN");
    const keys = new Set(sections.map((s) => s.key));
    const options = new Set(sections.flatMap((s) => ((s as { options?: { value: string }[] }).options ?? []).map((o) => `${s.key}=${o.value}`)));
    const unknown = PROFILE_LIST.flatMap((p) =>
      p.listing.hidden.filter((h) => h.startsWith("search=")).map((h) => h.slice(7)).filter((h) => !(keys as Set<string>).has(h) && !options.has(h)).map((h) => `${p.code}: ${h}`),
    );
    expect(unknown).toEqual([]);
  });

  it("India keeps every filter; the US drops power backup and builder floor", () => {
    const india = inCountry("IN");
    expect(optionValues(india, "amenities")).toContain("POWER_BACKUP");
    expect(optionValues(india, "subType")).toContain("independent-builder-floor");
    const us = inCountry("US");
    expect(optionValues(us, "amenities")).not.toContain("POWER_BACKUP");
    expect(optionValues(us, "subType")).not.toContain("independent-builder-floor");
    expect(us.map((s) => s.key)).toContain("budget");
  });

  it("cards and the property page use the US words; India reads as written", () => {
    expect(displayWord("Maintenance", "US")).toBe("HOA fee");
    expect(displayWord("Lift", "US")).toBe("Elevator");
    expect(displayWord("New booking", "US")).toBe("New construction");
    expect(displayWord("Maintenance", "IN")).toBe("Maintenance");
    expect(displayWord("Lift", "NZ")).toBe("Lift");
  });
});
