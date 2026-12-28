/**
 * @jest-environment node
 *
 * Google tests the home page from the USA, where the visitor's country is detected after the page is
 * shown. Anything above the fold that appears or disappears at that moment drops the speed score.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { renderToString } from "react-dom/server";
import { NearbySpotlight } from "../NearbySpotlight";
import { SignupBonusLine } from "../SignupBonusLine";

jest.mock("@/features/contactVerify/useSignupBonus", () => ({ useSignupBonus: () => 1000, formatCredits: (n: number) => String(n) }));

test("the signup line is already in the server HTML", () => {
  expect(renderToString(<SignupBonusLine />)).toContain("Sign up free");
});

test("the neighbourhood card stays for a country without example localities", () => {
  expect(renderToString(<NearbySpotlight byCountry={{}} />)).toContain("Know the neighbourhood");
});

test("the 'just getting started' city card is not above the banner or the neighbourhood card", () => {
  const src = readFileSync(join(__dirname, "../HomeExperience.tsx"), "utf8");
  const at = (tag: string) => src.indexOf(`<${tag}`);
  expect(at("CitySparseCard")).toBeGreaterThan(at("HomeBannerCarousel"));
  expect(at("CitySparseCard")).toBeGreaterThan(at("NearbySpotlight"));
});
