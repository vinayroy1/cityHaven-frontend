import { NextResponse, type NextRequest } from "next/server";

export interface GeoDetectionResult {
  /** Empty when only the country is known. */
  city: string;
  region?: string;
  country: string;
  latitude?: number;
  longitude?: number;
  source: "headers" | "default";
}

const DEFAULT_FALLBACK: GeoDetectionResult = {
  city: "Delhi",
  region: "Delhi",
  country: "IN",
  latitude: 28.6139,
  longitude: 77.209,
  source: "default",
};

/** Two-letter country from an edge header; null for Cloudflare's "XX" (unknown) and "T1" (Tor). */
function edgeCountry(value: string | null): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : null;
}

/** Cloudflare sends header text as UTF-8, which Node reads as Latin-1 ("ZÃ¼rich"). */
function utf8Header(value: string | null): string {
  if (!value) return "";
  const text = Buffer.from(value, "latin1").toString("utf8");
  return (text.includes("\uFFFD") ? value : text).trim();
}

const cityName = (city: string) => (city === "New Delhi" ? "Delhi" : city);

function coordinate(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Where the visitor is, from Cloudflare only: the country is on every request, the city needs
 * "Add visitor location headers" (Rules > Settings > Managed Transforms). Without a city, a visitor abroad
 * gets just the country; an Indian or unknown one (and local development) gets Delhi.
 */
export async function GET(req: NextRequest) {
  try {
    const { headers } = req;
    const country = edgeCountry(headers.get("cf-ipcountry"));
    const city = cityName(utf8Header(headers.get("cf-ipcity")));

    if (country && city) {
      return NextResponse.json({
        city,
        region: utf8Header(headers.get("cf-region")) || undefined,
        country,
        latitude: coordinate(headers.get("cf-iplatitude")),
        longitude: coordinate(headers.get("cf-iplongitude")),
        source: "headers",
      } satisfies GeoDetectionResult);
    }

    if (country && country !== DEFAULT_FALLBACK.country) {
      return NextResponse.json({ city: "", country, source: "headers" } satisfies GeoDetectionResult);
    }
    return NextResponse.json(DEFAULT_FALLBACK);
  } catch {
    return NextResponse.json(DEFAULT_FALLBACK);
  }
}
