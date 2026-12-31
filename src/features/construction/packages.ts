import type { ConstructionPackage } from "./types";

/** Same limits as the backend: 100–50,000 per sq.ft. */
const validRate = (x: ConstructionPackage) => x.ratePerSqft >= 100 && x.ratePerSqft <= 50_000;

/** Only packages with a rate are saved; empty preset rows are dropped. */
export const savablePackages = (pk: ConstructionPackage[] = []) =>
  pk.filter((x) => x.name.trim() && validRate(x)).map((x) => ({ ...x, includes: x.includes.filter((i) => i.trim()) }));

/** No rate is fine (the listing shows "Price on request"); a typed rate that can't be saved is not. */
export const packagesError = (pk: ConstructionPackage[] = []): string | undefined => {
  if (savablePackages(pk).length || !pk.some((x) => x.ratePerSqft > 0)) return undefined;
  return pk.some((x) => validRate(x))
    ? "Give the package a name, or clear its rate"
    : "This rate can't be used: 100–50,000 per sq.ft. Leave it empty to show 'Price on request'";
};
