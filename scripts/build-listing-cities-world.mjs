// Builds src/data/listing-cities-<cc>-extra.json: every city of one country in the backend that is not already
// in LISTING_CITIES. What pages they get is decided in listingCities.ts (UAE: cities + all localities;
// Nepal, UK, Malaysia, Ireland, Australia: city pages only).
// Guide key = "<cc>/" + urlSlug(name), as the backend builds it (guideCityKeys); a name shared by two
// cities gets a different key there, so such cities are skipped here.
// The other extra lists are read too, so slugs never clash across countries.
// Usage: node scripts/build-listing-cities-world.mjs <AE|NP|GB|MY|IE|AU> [apiBase]   (default https://awasio.com/api)
import { readFileSync, writeFileSync } from "node:fs";

const CC = (process.argv[2] ?? "").toUpperCase();
const SUFFIX = { AE: "uae", NP: "nepal", GB: "uk", MY: "malaysia", IE: "ireland", AU: "australia" }[CC];
if (!SUFFIX) throw new Error("usage: build-listing-cities-world.mjs <AE|NP|GB|MY|IE|AU> [apiBase]");
const API = process.argv[3] ?? "https://awasio.com/api";
// Guide-key and file prefix, as the backend's guideCountryPrefix: "uk" for GB, else the lowercase code.
const cc = CC === "GB" ? "uk" : CC.toLowerCase();
// Same as the backend's urlSlug (locations.service.ts), so guide keys match.
const slugify = (t) =>
  t.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";

const rows = [];
for (let offset = 0; ; offset += 100) {
  const res = await fetch(`${API}/v1/locations/cities?country=${CC}&limit=100&offset=${offset}`);
  const page = (await res.json()).data;
  rows.push(...page);
  if (page.length < 100) break;
}

const src = readFileSync(new URL("../src/constants/listingCities.ts", import.meta.url), "utf8");
const taken = new Set([...src.matchAll(/slug: "([^"]+)"/g)].map((m) => m[1]));
for (const f of ["india", "ae", "np", "uk", "my", "ie", "au"]) {
  if (f === cc) continue;
  try {
    for (const [slug] of JSON.parse(readFileSync(new URL(`../src/data/listing-cities-${f}-extra.json`, import.meta.url), "utf8")))
      taken.add(slug);
  } catch {} // not generated yet
}
const knownGuide = new Set([...src.matchAll(new RegExp(`guideKey: "(${cc}/[^"]+)"`, "g"))].map((m) => m[1]));

const nameCount = new Map();
for (const r of rows) nameCount.set(slugify(r.name), (nameCount.get(slugify(r.name)) ?? 0) + 1);

// States the API names differently from the form's state list (country registry `regions`).
const STATE_NAMES = { IE: { C: "County Cork", D: "County Dublin", G: "County Galway" }, MY: { Malacca: "Melaka" } }[CC] ?? {};
// Second copies of the same city in our database; next.config redirects them to the first.
const DUPLICATE_CITIES = new Set([
  "birmingham-west-midlands", "bristol-south-west-england", "edinburgh-midlothian-scotland", "leeds-west-yorkshire",
  "london-greater-london", "manchester-greater-manchester",
]);

const out = [];
const skipped = [];
for (const r of [...rows].sort((a, b) => a.name.localeCompare(b.name))) {
  const guideKey = `${cc}/${slugify(r.name)}`;
  if (knownGuide.has(guideKey)) continue;
  const shared = nameCount.get(slugify(r.name)) > 1;
  // A shared name's guide key may belong to the other city. UAE pages need it (locality pages), so skip;
  // city-only countries never use it, so keep the city, told apart by state ("springfield-queensland").
  if (shared && CC === "AE") {
    skipped.push(`${r.name} (${r.id})`);
    continue;
  }
  if (!shared) knownGuide.add(guideKey);
  let slug = shared && r.state ? `${slugify(r.name)}-${slugify(r.state)}` : slugify(r.name);
  if (DUPLICATE_CITIES.has(slug) || /duplicate of/i.test(r.name)) continue;
  if (taken.has(slug)) slug = `${slug}-${SUFFIX}`;
  if (taken.has(slug)) slug = `${slug}-${r.id}`;
  taken.add(slug);
  out.push([slug, r.name.trim(), STATE_NAMES[r.state] ?? (r.state ?? "").trim(), shared ? "" : guideKey]);
}

const file = new URL(`../src/data/listing-cities-${cc}-extra.json`, import.meta.url);
writeFileSync(file, "[\n" + out.map((c) => JSON.stringify(c)).join(",\n") + "\n]\n");
console.log(`${rows.length} ${CC} cities from the API, ${out.length} new → ${file.pathname}`);
if (skipped.length) console.log(`skipped (name shared by two cities): ${skipped.join(", ")}`);
