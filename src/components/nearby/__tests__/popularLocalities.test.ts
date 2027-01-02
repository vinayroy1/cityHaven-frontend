import { spotlightStops } from "@/app/homePage/lib/nearbySpotlight";
import { COUNTRY_LIST, DEFAULT_COUNTRY } from "@/config/countries";
import { POPULAR_LOCALITIES } from "../popularLocalities";

const at = (type: string, distanceKm: number) => ({ type, name: type, distanceKm });

describe("example localities of the neighbourhood card", () => {
  it("has at least 4 for every country, all of that country", () => {
    for (const { code } of COUNTRY_LIST) {
      const list = POPULAR_LOCALITIES[code] ?? [];
      expect([code, list.length >= 4]).toEqual([code, true]);
      expect(new Set(list).size).toBe(list.length);
      // Guide paths start with the country ("uk" for GB) except India's.
      const prefix = code === DEFAULT_COUNTRY ? /^[a-z-]+\/[a-z0-9-]+$/ : new RegExp(`^${code === "GB" ? "uk" : code.toLowerCase()}/[a-z-]+/[a-z0-9-]+$`);
      for (const path of list) expect(path).toMatch(prefix);
    }
  });

  it("shows something useful instead of a metro in another city", () => {
    const stops = spotlightStops([at("METRO_STATION", 50), at("HOSPITAL", 1), at("SHOPPING_MALL", 1), at("AIRPORT", 7), at("SUPERMARKET", 0.2), at("BUS_TERMINAL", 2), at("PARK", 1)]);
    expect(stops.map((s) => s.cat)).toEqual(["hospital", "mall", "airport", "supermarket", "bus", "park"]);
  });

  it("keeps the usual six tiles where all are near", () => {
    const stops = spotlightStops([at("PARK", 0.1), at("AIRPORT", 19), at("IT_PARK", 1.3), at("SHOPPING_MALL", 0.7), at("SCHOOL_COLLEGE", 0.3), at("HOSPITAL", 0.1), at("METRO_STATION", 0.1)]);
    expect(stops.map((s) => s.cat)).toEqual(["metro", "hospital", "school", "mall", "it", "airport"]);
  });
});
