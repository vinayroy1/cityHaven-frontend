/** The country notice appears after the page is shown, so it must float and never push the results down. */
import { readFileSync } from "fs";
import { join } from "path";

const read = (file: string) => readFileSync(join(__dirname, "../../..", file), "utf8");

test("the notice floats over the page", () => {
  expect(read("components/country/CountryResultsBanner.tsx")).toMatch(/data-country-notice[\s\S]{0,60}className="fixed /);
});

test("the signup bar hides and floating buttons move up while the notice shows", () => {
  expect(read("components/marketing/WelcomeCreditModal.tsx")).toContain("[body:has([data-country-notice])_&]:hidden");
  // The stylesheet the root layout loads, not the unused src/app/globals.css.
  expect(read("app/layout.tsx")).toContain('import "../styles/globals.css"');
  expect(read("styles/globals.css")).toMatch(/html:has\(\[data-country-notice\]\) \{\s*--signup-bar: 4\.25rem;/);
});
