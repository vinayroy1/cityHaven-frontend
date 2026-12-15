// GET /api/fx: INR exchange rates for the currencies of our countries, so prices charged in INR can show an
// estimate in the visitor's own currency ("₹499 ≈ £4.60"). Only an estimate: payments stay in INR.
// Source: open.er-api.com (free, no key, daily). Kept in memory for 12 h per server; if the source is down
// the last rates are served, else the built-in FALLBACK (approximate, December 2026).
import { NextResponse } from "next/server";
import { COUNTRIES } from "@/config/countries";

const SOURCE = "https://open.er-api.com/v6/latest/INR";
const TTL_MS = 12 * 60 * 60 * 1000;

/** 1 INR in each currency, approximate: used only when the source has never answered. */
const FALLBACK: Record<string, number> = {
  NPR: 1.6, BDT: 1.42, LKR: 3.5, AED: 0.042, AUD: 0.018, GBP: 0.0092, SGD: 0.015, EUR: 0.011, NZD: 0.02,
  MYR: 0.052, SAR: 0.043, QAR: 0.042, KWD: 0.0035, OMR: 0.0044, BHD: 0.0043,
};

type Fx = { base: "INR"; rates: Record<string, number>; updated: string; source: "live" | "fallback" };

const CURRENCIES = [...new Set(Object.values(COUNTRIES).map((c) => c.currency))].filter((c) => c !== "INR");
let cached: { at: number; fx: Fx } | null = null;

async function load(): Promise<Fx> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.fx;
  try {
    const res = await fetch(SOURCE, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    const d = await res.json();
    if (d?.result !== "success" || typeof d.rates !== "object") throw new Error("bad response");
    const rates: Record<string, number> = {};
    for (const c of CURRENCIES) if (typeof d.rates[c] === "number" && d.rates[c] > 0) rates[c] = d.rates[c];
    const fx: Fx = { base: "INR", rates: { ...FALLBACK, ...rates }, updated: new Date((d.time_last_update_unix ?? Date.now() / 1000) * 1000).toISOString(), source: "live" };
    cached = { at: Date.now(), fx };
    return fx;
  } catch {
    if (cached) return cached.fx; // stale beats nothing
    return { base: "INR", rates: FALLBACK, updated: "2026-12-15T00:00:00.000Z", source: "fallback" };
  }
}

export async function GET() {
  const fx = await load();
  return NextResponse.json(fx, { headers: { "Cache-Control": "public, max-age=3600" } });
}
