import { experienceYearsOf } from "../utils";

const year = new Date().getFullYear();

test("no answer means no years, never an invented 1", () => {
  expect(experienceYearsOf({ providerType: "COMPANY", experienceYears: null, yearEstablished: null })).toBe(0);
  expect(experienceYearsOf({ providerType: "INDIVIDUAL" })).toBe(0);
});

test("a company can give either answer; the longer one counts", () => {
  expect(experienceYearsOf({ providerType: "COMPANY", experienceYears: 12, yearEstablished: null })).toBe(12);
  expect(experienceYearsOf({ providerType: "COMPANY", experienceYears: 12, yearEstablished: year - 3 })).toBe(12);
  expect(experienceYearsOf({ providerType: "COMPANY", experienceYears: 1, yearEstablished: year - 9 })).toBe(9);
  expect(experienceYearsOf({ providerType: "INDIVIDUAL", experienceYears: 6 })).toBe(6);
});
