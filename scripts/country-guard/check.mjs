#!/usr/bin/env node
/**
 * Country guard: stops NEW hard-coded country values in src/. Money, phone, locale and
 * "is this India?" rules belong in the country registry (src/config/countryRegistry*.ts)
 * and its helpers, so a new country is one registry entry, not a code hunt.
 *
 * A file that serves India only opts out with "// country-guard: india-only (reason)" near its top.
 * Files that already have them are listed in baseline.json with their counts. The check fails when
 * a file gets more than its baseline, or a new file has any. Fewer is always fine.
 *
 *   node scripts/country-guard/check.mjs            check (runs in the build)
 *   node scripts/country-guard/check.mjs --update   after cleaning files up: lower the baseline
 *   node scripts/country-guard/check.mjs --report   counts per rule and the files with the most
 *
 * The same script lives in awasio-frontend and awasio-backend; keep the two copies identical.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const baselinePath = join(here, "baseline.json");

/** What is flagged, and where to use instead. */
const RULES = {
  rupee: { re: /₹/g, use: "formatMoney / formatMoneyShort / currencySymbol from the country's money settings" },
  "en-IN": { re: /["'`]en-IN["'`]/g, use: "the country's money.locale (formatNumber / formatMoney)" },
  "is-India": { re: /[!=]==?\s*["']IN["']|["']IN["']\s*[!=]==?/g, use: "a named registry setting, or isDefaultCountry()" },
  "indian-mobile": { re: /\[6-9\]\\d\{9\}/g, use: "parsePhone / normalizePhone / isValidPhone with the country" },
  "+91": { re: /\+91/g, use: "the country's phone.code (toInternationalPhone / maskPhone)" },
};

/** File marker for code that serves India only; the reason must be given in brackets. */
const INDIA_ONLY = /\/\/\s*country-guard:\s*india-only\s*\(.+\)/;

const EXCLUDE = [
  /^src\/config\/countr/, // the registry and its helpers
  /(^|\/)__tests__\//,
  /\.test\.tsx?$/,
  /(^|\/)__fixtures__\//,
];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(ts|tsx|mts|js|mjs|jsx)$/.test(name)) yield p;
  }
}

function scan() {
  const counts = {};
  for (const abs of files(join(root, "src"))) {
    const rel = relative(root, abs).split("\\").join("/");
    if (EXCLUDE.some((x) => x.test(rel))) continue;
    const text = readFileSync(abs, "utf8");
    // A file that only serves India (an India-only tool, India's own phone rules) says so near its top:
    //   // country-guard: india-only (why)
    if (INDIA_ONLY.test(text.slice(0, 2000))) continue;
    for (const [rule, { re }] of Object.entries(RULES)) {
      const n = (text.match(re) || []).length;
      if (n) (counts[rel] ??= {})[rule] = n;
    }
  }
  return counts;
}

const sorted = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, typeof o[k] === "object" ? sorted(o[k]) : o[k]]));
const now = scan();
const mode = process.argv[2];

if (mode === "--init") {
  writeFileSync(baselinePath, JSON.stringify(sorted(now), null, 2) + "\n");
  console.log(`Baseline written: ${Object.keys(now).length} files.`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));

if (mode === "--report") {
  const per = {};
  for (const f of Object.values(now)) for (const [r, n] of Object.entries(f)) per[r] = (per[r] || 0) + n;
  console.log("Hard-coded country values still in src/:", per);
  const top = Object.entries(now).map(([f, c]) => [f, Object.values(c).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]).slice(0, 20);
  for (const [f, n] of top) console.log(String(n).padStart(4), f);
  process.exit(0);
}

const problems = [];
for (const [file, c] of Object.entries(now)) {
  for (const [rule, n] of Object.entries(c)) {
    const allowed = baseline[file]?.[rule] ?? 0;
    if (n > allowed) problems.push(`${file}: ${n - allowed} new "${rule}" (use ${RULES[rule].use})`);
  }
}

if (mode === "--update") {
  if (problems.length) {
    console.error("Not lowering the baseline while there are new hard-coded values:\n  " + problems.join("\n  "));
    process.exit(1);
  }
  // Only ever lowers: keep the smaller of baseline and now, drop what is gone.
  const next = {};
  for (const [file, c] of Object.entries(now)) for (const [rule, n] of Object.entries(c)) (next[file] ??= {})[rule] = Math.min(n, baseline[file]?.[rule] ?? n);
  writeFileSync(baselinePath, JSON.stringify(sorted(next), null, 2) + "\n");
  console.log(`Baseline lowered: ${Object.keys(baseline).length} -> ${Object.keys(next).length} files.`);
  process.exit(0);
}

if (problems.length) {
  console.error(
    "Country guard: hard-coded country values were added. Read them from the country registry instead:\n  " +
      problems.join("\n  ") +
      "\n(Moved code? If the total did not grow, run `node scripts/country-guard/check.mjs --update` after fixing.)",
  );
  process.exit(1);
}
const left = Object.keys(now).length;
const cleaned = Object.keys(baseline).filter((f) => !now[f]).length;
console.log(`Country guard OK (${left} files still to clean${cleaned ? `; ${cleaned} cleaned, run --update to lower the baseline` : ""}).`);
