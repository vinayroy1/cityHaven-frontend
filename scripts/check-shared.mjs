#!/usr/bin/env node
/**
 * Fails the build when a file copied from awasio-backend (by `npm run shared:sync` there) was edited
 * by hand: its body must match the hash in its header. When the backend repo sits next to this one
 * (../awasio-backend, or BACKEND_DIR), it must also match the backend master copy.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FILES = [
  ["src/lib/search/placeMatch.generated.ts", "src/lib/search/placeMatch.ts"],
  ["src/lib/search/placeMatchCases.generated.ts", "src/lib/search/placeMatchCases.ts"],
];
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backend = resolve(process.env.BACKEND_DIR || resolve(root, "../awasio-backend"));
const fail = (msg) => {
  console.error(`Shared code check failed: ${msg}\nEdit the file in awasio-backend, then run \`npm run shared:sync\` there.`);
  process.exit(1);
};
for (const [copy, master] of FILES) {
  const file = readFileSync(resolve(root, copy), "utf8");
  const m = file.match(/^\/\/ shared-sha256: ([0-9a-f]{64})\n\n/m);
  if (!m) fail(`${copy} has no shared-sha256 header.`);
  const body = file.slice(file.indexOf(m[0]) + m[0].length);
  if (createHash("sha256").update(body).digest("hex") !== m[1]) fail(`${copy} was changed by hand.`);
  const src = resolve(backend, master);
  if (existsSync(src) && readFileSync(src, "utf8") !== body) fail(`${copy} differs from awasio-backend/${master}.`);
}
console.log("Shared code OK.");
