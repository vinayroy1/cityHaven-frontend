// Stored bands read in each country's money: India keeps its exact old labels.
import { projectValueUnits, turnoverOptions, TURNOVER_OPTIONS } from "@/features/construction/options";
import { budgetBands } from "@/components/interiors/wizard/custom/PortfolioManager";

describe("country bands", () => {
  it("India's turnover and budget bands are unchanged", () => {
    expect(turnoverOptions("IN").map((o) => o.label)).toEqual(["Under ₹5 Cr", "₹5–25 Cr", "₹25–100 Cr", "₹100–500 Cr", "Above ₹500 Cr"]);
    expect(TURNOVER_OPTIONS).toEqual(turnoverOptions("IN"));
    expect(budgetBands("IN")).toEqual(["Under ₹5L", "₹5–10L", "₹10–20L", "₹20–40L", "₹40L+"]);
    expect(projectValueUnits("IN")).toEqual({ contractLabel: "₹ crore", contractPerStored: 1, costLabel: "₹ lakh", costPerStored: 1 });
  });

  it("other countries read the same keys in their own money", () => {
    const us = turnoverOptions("US");
    expect(us.map((o) => o.value)).toEqual(TURNOVER_OPTIONS.map((o) => o.value));
    expect(us[0].label).toBe("Under $50 M");
    expect(us.every((o) => !o.label.includes("₹"))).toBe(true);
    expect(budgetBands("AE")[0]).toBe("Under AED 10K");
    expect(budgetBands("NP")[0]).toBe("Under Rs. 5L"); // lakh country, own symbol
    expect(projectValueUnits("US")).toEqual({ contractLabel: "$ million", contractPerStored: 10, costLabel: "$ thousand", costPerStored: 100 });
  });
});
