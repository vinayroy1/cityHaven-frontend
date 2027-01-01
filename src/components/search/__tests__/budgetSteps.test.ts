import { COUNTRY_LIST } from "@/config/countries";
import { affordableLimit, budgetSteps } from "../budgetSteps";

const LISTS = ["BUY", "RENT", "PG", "FLATMATE", "COMMERCIAL", "COMMERCIAL_RENT", "PLOT"] as const;

describe("price filter steps per country", () => {
  it.each(COUNTRY_LIST.map((c) => c.code))("%s: rising whole numbers, and the home page limits are among them", (cc) => {
    for (const list of LISTS) {
      const steps = budgetSteps(list, cc);
      expect(steps.every((v, i) => Number.isInteger(v) && v > (steps[i - 1] ?? 0))).toBe(true);
    }
    expect(budgetSteps("BUY", cc)).toContain(affordableLimit("BUY", cc));
    expect(budgetSteps("RENT", cc)).toContain(affordableLimit("RENT", cc));
  });

  it("India is unchanged", () => {
    expect(budgetSteps("BUY", "IN")).toEqual([1e6, 2e6, 3e6, 5e6, 7.5e6, 1e7, 1.5e7, 2e7, 3e7, 5e7, 1e8]);
    expect(budgetSteps("RENT", "IN")[0]).toBe(5000);
    expect(affordableLimit("BUY", "IN")).toBe(1e7);
    expect(affordableLimit("RENT", "IN")).toBe(50000);
  });

  it("other countries start at prices people there pay", () => {
    expect(budgetSteps("BUY", "GB")[0]).toBe(100_000);
    expect(budgetSteps("RENT", "GB")[0]).toBe(500);
    expect(budgetSteps("BUY", "AE")[0]).toBe(200_000);
    expect(budgetSteps("RENT", "AE")[0]).toBe(2_000);
    expect(budgetSteps("RENT", "KW")[0]).toBe(100);
  });
});
