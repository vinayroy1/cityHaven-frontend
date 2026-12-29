/** @jest-environment node */
import type { NextRequest } from "next/server";
import { GET } from "../route";

const ask = async (headers: Record<string, string>) =>
  (await GET({ headers: new Headers({ "x-forwarded-for": "203.0.113.7", ...headers }) } as NextRequest)).json();

const lookup = (countryCode: string, city: string) =>
  ({ ok: true, json: async () => ({ status: "success", city, regionName: "R", countryCode, lat: 1, lon: 2 }) }) as Response;

describe("visitor location", () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ ok: false } as Response);
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("uses Cloudflare's country when both lookups fail, without guessing Delhi", async () => {
    expect(await ask({ "cf-ipcountry": "US" })).toEqual({ city: "", country: "US", source: "headers" });
    fetchMock.mockRejectedValue(new Error("down"));
    expect(await ask({ "cf-ipcountry": "AE" })).toMatchObject({ city: "", country: "AE" });
  });

  it("takes the city from the lookup when the countries agree", async () => {
    fetchMock.mockResolvedValue(lookup("AE", "Dubai"));
    expect(await ask({ "cf-ipcountry": "AE" })).toMatchObject({ city: "Dubai", country: "AE", source: "ip_lookup" });
  });

  it("keeps Cloudflare's country when the lookup says another one", async () => {
    fetchMock.mockResolvedValue(lookup("IN", "Mumbai"));
    expect(await ask({ "cf-ipcountry": "US" })).toEqual({ city: "", country: "US", source: "headers" });
  });

  it("needs no lookup once Cloudflare sends the city, and reads its text correctly", async () => {
    expect(await ask({ "cf-ipcountry": "IN", "cf-ipcity": "New Delhi", "cf-iplatitude": "28.6", "cf-iplongitude": "77.2" })).toMatchObject({
      city: "Delhi", country: "IN", latitude: 28.6, longitude: 77.2,
    });
    const zurich = await ask({ "cf-ipcountry": "CH", "cf-ipcity": Buffer.from("Zürich", "utf8").toString("latin1") });
    expect(zurich).toEqual({ city: "Zürich", country: "CH", source: "headers" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["XX", "T1", ""])("ignores Cloudflare's unknown country %p", async (cc) => {
    expect(await ask({ "cf-ipcountry": cc })).toMatchObject({ city: "Delhi", country: "IN", source: "default" });
    fetchMock.mockResolvedValue(lookup("GB", "London"));
    expect(await ask({ "cf-ipcountry": cc })).toMatchObject({ city: "London", country: "GB" });
  });

  it("an Indian visitor still gets Delhi when the city is unknown", async () => {
    expect(await ask({ "cf-ipcountry": "IN" })).toMatchObject({ city: "Delhi", country: "IN" });
  });
});
