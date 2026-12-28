// Which features each country offers (country registry `features`) and where they live (config/featurePages).
import fs from "fs";
import path from "path";
import { PROFILE_LIST, getCountryProfile } from "@/config/countries";
import { FEATURE_NAMES, FEATURE_PAGES, featureOfPath, isPathInSitemap, isPathOn, linksFor } from "@/config/featurePages";
import { featureOffInUrl } from "@/components/country/FeatureOffPage";
import { listingSitemapXml } from "@/lib/seo/listingSitemap";
import { SEARCH_INTENT_SLUGS, SEARCH_VERTICALS } from "@/components/search/searchQuery";

const APP = path.join(__dirname, "../../app");

describe("feature pages", () => {
  it("every feature has its pages and a name, and every page is a real route", () => {
    const features = Object.keys(getCountryProfile("IN").features);
    expect(Object.keys(FEATURE_PAGES).sort()).toEqual([...features].sort());
    expect(Object.keys(FEATURE_NAMES).sort()).toEqual([...features].sort());
    const intents = new Set([...Object.values(SEARCH_INTENT_SLUGS), ...SEARCH_VERTICALS.map((v) => v.slug)].map((s) => `/${s}`));
    for (const p of Object.values(FEATURE_PAGES).flat()) {
      expect(intents.has(p) || fs.existsSync(path.join(APP, p.slice(1)))).toBe(true);
    }
  });

  it("India offers everything", () => {
    expect(Object.values(getCountryProfile("IN").features).every(Boolean)).toBe(true);
  });

  it("outside India: every listing except pandit; India-only tools off", () => {
    const on = { property: true, pg: true, flatmate: true, projects: true, stay: true, interiors: true, advisors: true, construction: true, architect: true };
    const off = { pandit: false, stampDuty: false, rentalAgreement: false, rentReceipt: false, homeLoans: false };
    for (const p of PROFILE_LIST.filter((p) => p.code !== "IN" && p.code !== "SA")) expect(p.features).toMatchObject({ ...on, ...off });
    // Saudi Arabia: no homes, rooms, flatmates or projects (they need a government ad licence); services stay.
    expect(getCountryProfile("SA").features).toMatchObject({ ...on, ...off, property: false, pg: false, flatmate: false, projects: false });
    // Every country entry has every feature switch.
    for (const p of PROFILE_LIST) expect(Object.keys(p.features).length).toBe(Object.keys(FEATURE_PAGES).length);
  });

  it("links and pages by country", () => {
    expect(featureOfPath("/pandit-vastu/ae/dubai")).toBe("pandit");
    expect(featureOfPath("/list-pandit-services?x=1")).toBe("pandit");
    expect(featureOfPath("/buy")).toBe("property");
    expect(featureOfPath("/blog")).toBeUndefined();
    expect(isPathOn("/pandit-vastu", "IN")).toBe(true);
    expect(isPathOn("/pandit-vastu", "US")).toBe(false);
    expect(isPathOn("/stamp-duty-calculator", "NP")).toBe(false);
    expect(isPathOn("/stays", "US")).toBe(true);
    expect(isPathOn("/new-projects", "US")).toBe(true);
    expect(isPathOn("/buy", "US")).toBe(true);
    const menu = [{ href: "/stays" }, { href: "/pandit-vastu" }, { href: "/home-loans" }];
    expect(linksFor(menu, (m) => m.href, "AE").map((m) => m.href)).toEqual(["/stays"]);
    expect(linksFor(menu, (m) => m.href, "IN")).toHaveLength(3);
  });

  it("country URLs of a switched-off feature get the notice; India's never do", () => {
    expect(featureOffInUrl("/pandit-vastu", ["ae", "dubai"])).toEqual({ feature: "pandit", countryCode: "AE" });
    expect(featureOffInUrl("/pandit-vastu", ["np", "kathmandu"])).toEqual({ feature: "pandit", countryCode: "NP" });
    expect(featureOffInUrl("/interior-designers", ["ae", "dubai"])).toBeNull();
    expect(featureOffInUrl("/interior-designers", ["us", "austin"])).toBeNull();
    expect(featureOffInUrl("/agents", ["us", "austin"])).toBeNull();
    expect(featureOffInUrl("/pandit-vastu", ["delhi"])).toBeNull();
    expect(featureOffInUrl("/stays", ["ae", "dubai"])).toBeNull();
  });

  it("Saudi Arabia: property pages closed, services open, nothing in the sitemaps", () => {
    for (const p of ["/buy", "/rent", "/pg", "/commercial", "/plot", "/coworking-space", "/flatmate", "/new-projects", "/post-project", "/post-property-free"]) {
      expect(isPathOn(p, "SA")).toBe(false);
      expect(isPathOn(p, "AE")).toBe(true);
      expect(isPathOn(p, "IN")).toBe(true);
    }
    expect(featureOffInUrl("/buy", ["sa", "riyadh"])).toEqual({ feature: "property", countryCode: "SA" });
    expect(featureOffInUrl("/new-projects", ["sa", "some-project"])).toEqual({ feature: "projects", countryCode: "SA" });
    expect(featureOffInUrl("/buy", ["ae", "dubai"])).toBeNull();
    for (const p of ["/stays", "/agents", "/interior-designers", "/construction-companies", "/architects"]) {
      expect(isPathOn(p, "SA")).toBe(true);
      expect(isPathInSitemap(p, "SA")).toBe(false);
      expect(isPathInSitemap(p, "AE")).toBe(true);
      expect(isPathInSitemap(p, null)).toBe(true);
    }
    expect(PROFILE_LIST.filter((p) => !p.seo.sitemap).map((p) => p.code)).toEqual(["SA"]);
  });

  it("sitemaps leave out switched-off pages; India's are unchanged", async () => {
    const us = (await listingSitemapXml("listing-cities-us-1.xml")) ?? "";
    expect(us).not.toContain("/list-pandit-services/");
    expect(us).toContain("/post-property-free/");
    expect(us).toContain("/list-your-hotel/");
    expect(us).toContain("/post-project/");
    expect(us).toContain("/list-interior-business/");
    const np = (await listingSitemapXml("listing-cities-np-1.xml")) ?? "";
    expect(np).not.toContain("/list-pandit-services/");
    expect(np).toContain("/list-interior-business/");
    const india = (await listingSitemapXml("listing-cities-in-1.xml")) ?? "";
    expect(india).toContain("/list-pandit-services/");
  });
});
