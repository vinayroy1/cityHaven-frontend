import * as architect from "@/features/architect/packages";
import * as construction from "../packages";

const rate = (ratePerSqft: number, name = "Basic") => ({ name, ratePerSqft, includes: [] });
const price = (p: number, unit: "PER_SQFT" | "FIXED" = "PER_SQFT", name = "Basic") => ({ name, unit, price: p, includes: [] });

test("a listing without any price can be posted", () => {
  expect(construction.packagesError([rate(0), rate(0)])).toBeUndefined();
  expect(construction.packagesError([])).toBeUndefined();
  expect(architect.packagesError([price(0), price(0, "FIXED")])).toBeUndefined();
});

test("a typed price that can't be saved is reported, not dropped", () => {
  expect(construction.packagesError([rate(50)])).toContain("can't be used");
  expect(construction.packagesError([rate(60_000)])).toContain("can't be used");
  expect(construction.packagesError([rate(1500, " ")])).toContain("name");
  expect(architect.packagesError([price(8000)])).toContain("can't be used");
  expect(architect.packagesError([price(100, "FIXED")])).toContain("can't be used");
});

test("good prices are saved, empty rows dropped", () => {
  expect(construction.savablePackages([rate(1500), rate(0)])).toHaveLength(1);
  expect(construction.packagesError([rate(1500), rate(0)])).toBeUndefined();
  expect(architect.savablePackages([price(15), price(15_000, "FIXED"), price(0)])).toHaveLength(2);
});
