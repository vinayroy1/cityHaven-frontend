import { PROFILE_LIST } from "@/config/countries";
import { countryCodeToSave, countryFromName, savedCountryName } from "@/components/propertyListing/CountryStateSelects";
import { constructionFormCopy, shownOptions, CERTIFICATION_OPTIONS } from "@/features/construction/options";
import { advisorLicence } from "@/features/advisors/licence";
import { homeType, indoorAreaLabel, postalText, projectHasRera } from "./projectWords";

const abroad = PROFILE_LIST.map((p) => p.code).filter((c) => c !== "IN");

describe("words for projects, companies and agents by country", () => {
  it("India reads as before, also for projects without a country", () => {
    for (const cc of ["IN", null, undefined]) {
      expect(projectHasRera(cc)).toBe(true);
      expect(homeType("3 BHK", cc)).toBe("3 BHK");
      expect(homeType("1 RK", cc)).toBe("1 RK");
      expect(indoorAreaLabel(cc)).toBe("Carpet Area");
      expect(postalText("560066", cc)).toBe(", pincode 560066");
      expect(advisorLicence(cc).tag).toBe("RERA registered");
    }
  });

  it("no RERA, BHK, RK, carpet area or pincode anywhere else", () => {
    for (const cc of abroad) {
      const words = [homeType("3 BHK", cc), homeType("2.5 BHK", cc), homeType("5+ BHK", cc), homeType("1 RK", cc), indoorAreaLabel(cc), postalText("2000", cc), ...Object.values(advisorLicence(cc)).map(String)].join(" ");
      expect([cc, words]).toEqual([cc, expect.not.stringMatching(/RERA|BHK|\bRK\b|carpet|pincode/i)]);
      expect([cc, projectHasRera(cc)]).toEqual([cc, false]);
    }
    expect(homeType("2 BHK", "AE")).toBe("2 Bed");
    expect(homeType("Villa", "AE")).toBe("Villa");
  });

  it("a postal code of only zeros is no postal code", () => {
    for (const code of ["00000", "0", "", null]) expect(postalText(code, "AE")).toBe("");
  });

  it("the construction form names no Indian departments or papers abroad", () => {
    for (const cc of abroad) expect(JSON.stringify(constructionFormCopy(cc))).not.toMatch(/PWD|NHAI|Bihar|MSME|Startup India|CIDC|TMT|ISI |BUILDER_FLOOR|MES/);
    expect(constructionFormCopy("IN").certifications).toBe(CERTIFICATION_OPTIONS);
    // A saved Indian answer still shows while editing.
    expect(shownOptions(constructionFormCopy("AE").certifications, CERTIFICATION_OPTIONS, ["MSME"]).map((o) => o.value)).toContain("MSME");
  });
});

describe("country of the construction, architect and pandit forms", () => {
  it("knows the short names city pages use", () => {
    expect(countryFromName("UAE").code).toBe("AE");
    expect(countryFromName("United Arab Emirates").code).toBe("AE");
    expect(countryFromName(undefined).code).toBe("IN");
  });

  it("sends the code the API stores, and reads a saved code back", () => {
    for (const p of PROFILE_LIST) {
      const name = savedCountryName({ countryCode: p.code });
      expect(countryCodeToSave({ country: name })).toBe(p.code);
    }
    expect(savedCountryName({ country: "Nepal", countryCode: "IN" })).toBe("Nepal"); // a city page's place wins
    expect(savedCountryName(null)).toBeUndefined();
  });
});
