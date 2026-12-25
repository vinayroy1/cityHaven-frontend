import { saveHomeCity, savedHomeCity, getUserPreferredCity } from "../geoService";
import { setSelectedCountry } from "@/lib/country/countryStore";

const setCountry = (cc: string) => { setSelectedCountry(cc, "manual"); };

describe("saved home city belongs to one country", () => {
  beforeEach(() => localStorage.clear());

  it("is used only in the country it was saved for", () => {
    setCountry("IN");
    saveHomeCity("Delhi");
    expect(savedHomeCity()).toBe("Delhi");
    localStorage.setItem("awasio.home.city.country", "IN");
    setCountry("AE");
    localStorage.setItem("awasio.home.city", "Delhi"); // even if a stale value survives
    localStorage.setItem("awasio.home.city.country", "IN");
    expect(savedHomeCity()).toBeUndefined();
    expect(getUserPreferredCity("Dubai")).toBe("Dubai");
  });

  it("an older save without a country counts as India", () => {
    setCountry("IN");
    localStorage.setItem("awasio.home.city", "Pune");
    expect(savedHomeCity()).toBe("Pune");
    setCountry("US");
    localStorage.setItem("awasio.home.city", "Pune");
    expect(savedHomeCity()).toBeUndefined();
  });

  it("an empty value forgets it", () => {
    setCountry("IN");
    saveHomeCity("Delhi");
    saveHomeCity("");
    expect(savedHomeCity()).toBeUndefined();
  });
});
