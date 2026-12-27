import { isPlotType, plotAreaText, plotAreaToSqft, projectKind } from "../plots";

describe("plot projects", () => {
  it("knows plots from homes, including the names already saved", () => {
    for (const t of ["Residential Plot", "Commercial Plot", "Plot - 30x40 (1,200 sq.ft)", "Residential Plot (150 Sq. Yd.)"]) expect(isPlotType(t)).toBe(true);
    for (const t of ["2 BHK", "Villa", "3 BHK on 200 yd plot", "", null, undefined]) expect(isPlotType(t)).toBe(false);
  });
  it("tells what a project sells", () => {
    expect(projectKind([])).toBe("HOMES");
    expect(projectKind([{ bhkType: "2 BHK" }])).toBe("HOMES");
    expect(projectKind([{ bhkType: "Residential Plot" }])).toBe("PLOTS");
    expect(projectKind([{ bhkType: "Villa" }, { bhkType: "Residential Plot" }])).toBe("BOTH");
  });
  it("saves sq.ft and shows sq.yd in India", () => {
    expect(plotAreaToSqft(200, "sqyd")).toBe(1800);
    expect(plotAreaToSqft(1200, "sqft")).toBe(1200);
    expect(plotAreaToSqft(100, "sqm")).toBe(1076);
    expect(plotAreaText(1800, "IN")).toBe("1,800 sq.ft (200 sq.yd)");
    expect(plotAreaText(1800, "AE")).toBe("1,800 sq.ft");
  });
});
