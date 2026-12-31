import type { ArchitectPackage } from "./types";

/** Same limits as the backend: 1–5,000 per sq.ft, or a fixed price from 500. */
const validPrice = (x: ArchitectPackage) =>
  x.unit === "FIXED" ? x.price >= 500 && x.price <= 10_000_000 : x.price >= 1 && x.price <= 5000;

/** Only packages with a price are saved; empty preset rows are dropped. */
export const savablePackages = (pk: ArchitectPackage[] = []) =>
  pk.filter((x) => x.name.trim() && validPrice(x)).map((x) => ({ ...x, includes: x.includes.filter((i) => i.trim()) }));

/** No price is fine (the listing shows "Price on request"); a typed price that can't be saved is not. */
export const packagesError = (pk: ArchitectPackage[] = []): string | undefined => {
  if (savablePackages(pk).length || !pk.some((x) => x.price > 0)) return undefined;
  return pk.some((x) => validPrice(x))
    ? "Give the package a name, or clear its price"
    : "This price can't be used: 1–5,000 per sq.ft, or a fixed price from 500. Leave it empty to show 'Price on request'";
};
