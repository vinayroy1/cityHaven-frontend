import { NextResponse, type NextRequest } from "next/server";

export interface GeoDetectionResult {
  /** Empty when only the country is known. */
  city: string;
  region?: string;
  country: string;
  latitude?: number;
  longitude?: number;
  source: "headers" | "ip_lookup" | "default";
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

/** Client IP for the lookup services; "" on localhost (they then use this machine's public IP). */
function lookupIp(headers: Headers): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "";
  const local = ip === "127.0.0.1" || ip === "::1" || ["192.168.", "10.", "172."].some((p) => ip.startsWith(p));
  return local ? "" : ip;
}

async function fetchJson(url: string) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500), cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** City (and country) of an IP from the free lookup services. */
async function lookupByIp(ip: string): Promise<GeoDetectionResult | null> {
  const a = await fetchJson(ip ? `http://ip-api.com/json/${ip}` : "http://ip-api.com/json");
  if (a?.status === "success" && a.city && a.countryCode) {
    return {
      city: cityName(a.city),
      region: a.regionName,
      country: a.countryCode,
      latitude: coordinate(a.lat),
      longitude: coordinate(a.lon),
      source: "ip_lookup",
    };
  }
  const b = await fetchJson(ip ? `https://ipapi.co/${ip}/json/` : "https://ipapi.co/json/");
  if (b?.city && b.country_code && !b.error) {
    return {
      city: cityName(b.city),
      region: b.region,
      country: b.country_code,
      latitude: coordinate(b.latitude),
      longitude: coordinate(b.longitude),
      source: "ip_lookup",
    };
  }
  return null;
}

/**
 * Where the visitor is. The country always comes from Cloudflare when it sends one (it does on every request).
 * The city comes from Cloudflare too once "Add visitor location headers" is on there; until then from an IP
 * lookup, which can fail without making a visitor abroad look Indian.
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

    const found = await lookupByIp(lookupIp(headers));
    // A lookup that places the visitor in another country than Cloudflare has the wrong city too.
    if (found && (!country || found.country === country)) return NextResponse.json(found);
    if (country && country !== DEFAULT_FALLBACK.country) {
      return NextResponse.json({ city: "", country, source: "headers" } satisfies GeoDetectionResult);
    }
    return NextResponse.json(DEFAULT_FALLBACK);
  } catch {
    return NextResponse.json(DEFAULT_FALLBACK);
  }
}
