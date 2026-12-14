// Builds src/data/listing-cities-india-extra.json: every Indian city in the backend that is not already in
// LISTING_CITIES / LISTING_STATES. Those cities get city-level listing pages only (no locality pages).
// Usage: node scripts/build-listing-cities-india.mjs [apiBase]   (default https://awasio.com/api)
import { readFileSync, writeFileSync } from "node:fs";

const API = process.argv[2] ?? "https://awasio.com/api";
const slugify = (t) =>
  t.toLowerCase().replace(/&/g, " and ").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const rows = [];
for (let offset = 0; ; offset += 100) {
  const res = await fetch(`${API}/v1/locations/cities?country=IN&limit=100&offset=${offset}`);
  const page = (await res.json()).data;
  rows.push(...page);
  if (page.length < 100) break;
}

// Existing hand-curated cities and states: slug, plus "name|state" for Indian cities.
const src = readFileSync(new URL("../src/constants/listingCities.ts", import.meta.url), "utf8");
const existing = [...src.matchAll(/slug: "([^"]+)", city: "([^"]*)", state: "([^"]+)", country: "([^"]+)"/g)];
const taken = new Set(existing.map((m) => m[1]));
const known = new Set(existing.filter((m) => m[4] === "India").map((m) => `${slugify(m[2])}|${slugify(m[3])}`));

const nameCount = new Map();
for (const r of rows) nameCount.set(slugify(r.name), (nameCount.get(slugify(r.name)) ?? 0) + 1);

const out = [];
const seen = new Set();
for (const r of [...rows].sort((a, b) => a.name.localeCompare(b.name) || a.state.localeCompare(b.state))) {
  const name = slugify(r.name);
  const pair = `${name}|${slugify(r.state)}`;
  if (!name || known.has(pair) || seen.has(pair)) continue;
  seen.add(pair);
  // Bare name when it is unique in India; otherwise name + state ("aurangabad-bihar").
  let slug = nameCount.get(name) === 1 && !taken.has(name) ? name : `${name}-${slugify(r.state)}`;
  if (taken.has(slug)) slug = `${slug}-${r.id}`;
  taken.add(slug);
  out.push([slug, r.name.trim(), r.state.trim()]);
}

const file = new URL("../src/data/listing-cities-india-extra.json", import.meta.url);
writeFileSync(file, "[\n" + out.map((c) => JSON.stringify(c)).join(",\n") + "\n]\n");
console.log(`${rows.length} Indian cities from the API, ${out.length} new → ${file.pathname}`);
