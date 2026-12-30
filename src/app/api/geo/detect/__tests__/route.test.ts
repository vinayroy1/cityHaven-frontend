/** @jest-environment node */
import type { NextRequest } from "next/server";
import { GET } from "../route";

const ask = async (headers: Record<string, string>) => (await GET({ headers: new Headers(headers) } as NextRequest)).json();

describe("visitor location from Cloudflare", () => {
  it("uses its city and country", async () => {
    expect(
      await ask({ "cf-ipcountry": "IN", "cf-ipcity": "New Delhi", "cf-region": "Delhi", "cf-iplatitude": "28.6", "cf-iplongitude": "77.2" }),
    ).toEqual({ city: "Delhi", region: "Delhi", country: "IN", latitude: 28.6, longitude: 77.2, source: "headers" });
  });

  it("reads accented city names correctly", async () => {
    const zurich = await ask({ "cf-ipcountry": "CH", "cf-ipcity": Buffer.from("Zürich", "utf8").toString("latin1") });
    expect(zurich).toEqual({ city: "Zürich", country: "CH", source: "headers" });
  });

  it("without a city, keeps a foreign country and guesses no city", async () => {
    expect(await ask({ "cf-ipcountry": "US" })).toEqual({ city: "", country: "US", source: "headers" });
  });

  it.each(["IN", "XX", "T1", ""])("without a city, country %p gets Delhi", async (cc) => {
    expect(await ask({ "cf-ipcountry": cc })).toMatchObject({ city: "Delhi", country: "IN", source: "default" });
  });
});
