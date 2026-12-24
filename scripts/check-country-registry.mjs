#!/usr/bin/env node
/**
 * Fails the build when src/config/countryRegistry.generated.ts was edited by hand: its body must
 * match the hash stamped in its header. When the backend repo sits next to this one
 * (../awasio-backend, or BACKEND_DIR), it must also match the backend master copy.
 * Fix either failure by editing the backend file and running `npm run countries:sync` there.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = readFileSync(resolve(root, "src/config/countryRegistry.generated.ts"), "utf8");
const m = file.match(/^\/\/ registry-sha256: ([0-9a-f]{64})\n\n/m);
const fail = (msg) => {
  console.error(`Country registry check failed: ${msg}\nEdit awasio-backend/src/config/countryRegistry.ts, then run \`npm run countries:sync\` in awasio-backend.`);
  process.exit(1);
};
if (!m) fail("the generated file has no registry-sha256 header.");
const body = file.slice(file.indexOf(m[0]) + m[0].length);
if (createHash("sha256").update(body).digest("hex") !== m[1]) fail("countryRegistry.generated.ts was changed by hand.");

const backend = resolve(process.env.BACKEND_DIR || resolve(root, "../awasio-backend"), "src/config/countryRegistry.ts");
if (existsSync(backend) && readFileSync(backend, "utf8") !== body) fail("the frontend copy differs from the backend master.");
console.log("Country registry OK.");
