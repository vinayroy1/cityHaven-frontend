import { render } from "@testing-library/react";
import { SearchCountryProvider, cityPageCountry, useSearchCountry } from "../searchCountry";
import { budgetConfig, filterSectionsFor } from "../searchConfig";

jest.mock("@/lib/country/useCountry", () => ({ useCountryCode: () => "GB" }));

const Show = ({ city }: { city?: string }) => <p>{useSearchCountry(city)}</p>;
const shown = (ui: React.ReactElement) => {
  const { container, unmount } = render(ui);
  const text = container.textContent;
  unmount();
  return text;
};

describe("country used by the search controls (UK visitor)", () => {
  it("a city's page is in the URL's country, else its listings', else India", () => {
    expect(cityPageCountry("Dubai", "ae", "IN")).toBe("AE");
    expect(cityPageCountry("Dubai", null, "AE")).toBe("AE");
    expect(cityPageCountry("Gurugram", null, null)).toBe("IN");
    expect(cityPageCountry(undefined, "ae", null)).toBeNull();
  });

  it("uses the page's city's country there, the site's everywhere else", () => {
    const page = (city?: string) => shown(<SearchCountryProvider city="Gurugram" country="IN"><Show city={city} /></SearchCountryProvider>);
    expect(page("gurugram")).toBe("IN");
    expect(page("London")).toBe("GB"); // newly picked in the search bar
    expect(shown(<SearchCountryProvider country={null}><Show /></SearchCountryProvider>)).toBe("GB");
    expect(shown(<Show city="London" />)).toBe("GB"); // home page
  });

  it("formats the budget and words for the country given", () => {
    expect(budgetConfig({ intent: "BUY" }, "IN").format(1_000_000)).toBe("₹10 L");
    expect(budgetConfig({ intent: "BUY" }, "GB").format(1_000_000)).toContain("£");
    const bedrooms = (cc: string) => filterSectionsFor("BUY", undefined, cc)
        .flatMap((s) => ("options" in s ? s.options.map((o) => o.label) : []))
        .join();
    expect(bedrooms("IN")).toContain("BHK");
    expect(bedrooms("GB")).not.toContain("BHK");
  });
});
