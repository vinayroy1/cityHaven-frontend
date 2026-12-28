import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { PropertyListingLocalitySelector } from "@/components/propertyListing/PropertyListingLocalitySelector";
import { fetchAwasioSuggestions } from "@/lib/awasioSuggestions";
import { useListingFunnel } from "@/lib/listingFunnel";
import { looksLike } from "@/lib/useLocalityTracker";

jest.mock("@/lib/awasioSuggestions");
const suggestions = fetchAwasioSuggestions as jest.Mock;
const baner = { id: "baner", type: "LOCALITY", title: "Baner", location: { city: "Pune", locality: "Baner" } };

type Sent = { event: string; data?: { message?: string; typed?: string; matches?: number; city?: string } };
let sent: Sent[] = [];
const problems = () => sent.filter((e) => e.event === "step_error").map((e) => e.data!);
/** In small steps, so the screen updates between timers as it does for real. */
const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 100) await act(async () => void (await jest.advanceTimersByTimeAsync(Math.min(left, 100))));
};

function Form({ city = "Pune", disabled = false }: { city?: string; disabled?: boolean }) {
  useListingFunnel("property", { steps: ["Location"], stepIndex: 0, disabled });
  const [value, setValue] = React.useState("");
  return (
    <>
      <PropertyListingLocalitySelector value={value} cityName={city} onChange={(l) => setValue(l.name)} />
      <p>outside</p>
    </>
  );
}
const open = () => fireEvent.focus(screen.getByRole("textbox"));
const type = (value: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value } });
const tapOutside = () => fireEvent.mouseDown(screen.getByText("outside"));

beforeEach(() => {
  jest.useFakeTimers();
  sent = [];
  sessionStorage.clear();
  global.fetch = jest.fn(async (_url, init) => {
    sent.push(...JSON.parse(init.body).events);
    return {};
  }) as unknown as typeof fetch;
  suggestions.mockReset().mockImplementation(async (q: string) => ({ data: /zz/.test(q) ? [{ ...baner, id: "v", title: "Viman Nagar" }] : [baner], pagination: { hasNextPage: false } }));
});
afterEach(() => jest.useRealTimers());

test("typed a name and tapped away", async () => {
  render(<Form />);
  await wait(10);
  open();
  type("Baner");
  await wait(500);
  tapOutside();
  await wait(3500);
  expect(problems()).toEqual([expect.objectContaining({ message: "Locality: typed a name but closed the list without choosing it", typed: "Baner", matches: 1, city: "Pune" })]);
});

test("choosing one, or using what was typed, is not a problem", async () => {
  render(<Form />);
  await wait(10);
  open();
  type("Baner");
  await wait(500);
  fireEvent.click(screen.getByTitle("Baner"));
  await wait(3500);
  expect(problems()).toEqual([]);
});

test("a locality we don't have is recorded once typing stops, without phone numbers", async () => {
  render(<Form />);
  await wait(10);
  open();
  type("zz");
  await wait(400);
  type("zz nagar 98765 43210");
  await wait(5000);
  expect(problems().map((p) => p.message)).toEqual(['Locality not in our list: "zz nagar …" (Pune)']);
});

test("listed names that could be what was typed", () => {
  expect(looksLike("Hinjawadi", "Hinjewadi")).toBe(true);
  expect(looksLike("Sector 45", "Sector 45, Golf Course Ext Road")).toBe(true);
  expect(looksLike("Sector 45", "Sector 12")).toBe(false);
  expect(looksLike("Qwxyz Nagar", "Viman Nagar")).toBe(false);
  expect(looksLike("बाणेर", "बाणेर")).toBe(true);
});

test("list that can't load is not reported as a missing locality", async () => {
  render(<Form />);
  await wait(10);
  open();
  suggestions.mockRejectedValue(new Error("offline"));
  type("Baner");
  await wait(5000);
  expect(problems().map((p) => p.message)).toEqual(["Locality: list couldn't load"]);
});

test("slow list", async () => {
  render(<Form />);
  await wait(10);
  open();
  suggestions.mockImplementation(() => new Promise(() => {}));
  type("Baner");
  await wait(7000);
  expect(problems().map((p) => p.message)).toEqual(["Locality: list took more than 3 seconds to load"]);
});

test("leaving the page with the list open, and tapping before a city", async () => {
  const { unmount } = render(<Form />);
  await wait(10);
  open();
  type("Baner");
  await wait(500);
  unmount();
  await wait(3500);
  expect(problems().map((p) => p.message)).toEqual(["Locality: typed a name but left the page without choosing it"]);
  expect(sent.at(-1)?.event).toBe("form_leave");

  sent = [];
  render(<Form city="" />);
  fireEvent.click(screen.getByRole("textbox").parentElement!);
  await wait(3500);
  expect(problems().map((p) => p.message)).toEqual(["Locality: tapped before choosing a city"]);
});

test("nothing is recorded where the form isn't tracked (edits, search pages)", async () => {
  render(<Form disabled />);
  await wait(10);
  open();
  type("Baner");
  await wait(500);
  tapOutside();
  await wait(3500);
  expect(sent).toEqual([]);
});
