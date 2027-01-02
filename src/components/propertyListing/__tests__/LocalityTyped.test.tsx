import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { PropertyListingLocalitySelector } from "../PropertyListingLocalitySelector";
import { fetchAwasioSuggestions } from "@/lib/awasioSuggestions";

jest.mock("@/lib/awasioSuggestions");
const loc = (title: string) => ({ id: title, type: "LOCALITY", title, location: { city: "Pune", locality: title, pincode: 411045 } });
let requests: { url: string; body: Record<string, unknown> }[] = [];
const order: string[] = [];

const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 100) await act(async () => void (await jest.advanceTimersByTimeAsync(Math.min(left, 100))));
};

function Form({ forListing = true, start = "" }: { forListing?: boolean; start?: string }) {
  const [value, setValue] = React.useState(start);
  return (
    <>
      <PropertyListingLocalitySelector forListing={forListing} value={value} cityName="Pune" selectedState="Maharashtra" onChange={(l) => { order.push(`set ${l.name}`); setValue(l.name); }} />
      <button onClick={() => order.push("post")}>Post</button>
      <output>{value}</output>
    </>
  );
}
const type = async (value: string) => {
  fireEvent.focus(screen.getByRole("textbox"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value } });
  await wait(400);
};
const tap = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.click(el);
};
const chosen = () => screen.getByRole("status").textContent;

let n = 0;
/** Each test types its own name: one name is sent once per visit. */
const fresh = () => `Qwx Vihar ${++n}`;

beforeEach(() => {
  jest.useFakeTimers();
  requests = [];
  order.length = 0;
  global.fetch = jest.fn(async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(init.body) });
    return {};
  }) as unknown as typeof fetch;
  (fetchAwasioSuggestions as jest.Mock).mockImplementation(async (q: string) => ({ data: /qwx/i.test(q) ? [loc("Viman Nagar"), loc("Anand Nagar")] : [loc("Baner")], pagination: { hasNextPage: false } }));
});
afterEach(() => {
  window.dispatchEvent(new Event("pagehide")); // send what is still waiting, so it can't leak into the next test
  jest.useRealTimers();
});

test("typed and tapped Post: the name is kept before Post runs, and sent to staff later", async () => {
  const name = fresh();
  render(<Form />);
  await wait(100);
  await type(name);
  tap(screen.getByText("Post"));
  expect(order).toEqual([`set ${name}`, "post"]);
  expect(chosen()).toBe(name);
  expect(requests).toEqual([]);
  await wait(4500);
  expect(requests).toEqual([{ url: expect.stringContaining("/locality-requests"), body: { name, cityName: "Pune", stateName: "Maharashtra", countryCode: "IN", path: "/" } }]);
});

test("a listed name typed in full picks the listed one, no request", async () => {
  render(<Form />);
  await wait(100);
  await type("baner");
  tap(screen.getByText("Post"));
  expect(chosen()).toBe("Baner");
  await wait(5000);
  expect(requests).toEqual([]);
});

test("nothing like it in the list: using the typed name is offered first", async () => {
  const name = fresh();
  render(<Form />);
  await wait(100);
  await type(name);
  const options = screen.getAllByRole("button").map((b) => b.textContent);
  expect(options[0]).toContain(`Use "${name}"`);
  expect(options.join()).not.toContain("as Custom Locality");
  tap(screen.getByText(`Use "${name}"`));
  expect(chosen()).toBe(name);
});

test("changed to a listed one straight away: nothing is sent", async () => {
  render(<Form />);
  await wait(100);
  await type(fresh());
  tap(screen.getByText("Post"));
  await wait(1000);
  fireEvent.click(screen.getByLabelText("Clear locality"));
  await type("Ban");
  tap(screen.getByTitle("Baner"));
  await wait(5000);
  expect(chosen()).toBe("Baner");
  expect(requests).toEqual([]);
});

test("leaving the page sends a waiting name; a failed request is silent", async () => {
  const name = fresh();
  global.fetch = jest.fn(async () => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
  render(<Form />);
  await wait(100);
  await type(name);
  tap(screen.getByText("Post"));
  window.dispatchEvent(new Event("pagehide"));
  expect(global.fetch).toHaveBeenCalledTimes(1);
  await wait(5000);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(chosen()).toBe(name);
});

test("a chosen locality is not replaced by a half-typed search", async () => {
  render(<Form start="Kothrud" />);
  await wait(100);
  fireEvent.click(screen.getByText("Kothrud", { selector: "span" }));
  await type("Wak");
  tap(screen.getByText("Post"));
  await wait(500);
  expect(chosen()).toBe("Kothrud");
});

test("search filters work as before", async () => {
  render(<Form forListing={false} />);
  await wait(100);
  await type(fresh());
  expect(screen.queryByText(/Not in our list yet/)).toBeNull();
  tap(screen.getByText("Post"));
  await wait(5000);
  expect(chosen()).toBe("");
  expect(requests).toEqual([]);
});

function Areas({ start = [] as string[], onAreasLoaded }: { start?: string[]; onAreasLoaded?: (city: string, has: boolean) => void }) {
  const [values, setValues] = React.useState(start);
  return (
    <>
      <PropertyListingLocalitySelector forListing multiple values={values} onValuesChange={setValues} onAreasLoaded={onAreasLoaded} cityName="Brainerd" countryCode="US" />
      <button>Post</button>
      <output>{values.join(",")}</output>
    </>
  );
}

test("several areas: the first typed name is kept on tapping away, a half-typed extra one is not added", async () => {
  const name = fresh();
  const { unmount } = render(<Areas />);
  await wait(100);
  await type(name);
  tap(screen.getByText("Post"));
  await wait(500);
  expect(chosen()).toBe(name);
  unmount();
  render(<Areas start={["Baner"]} />);
  await wait(100);
  await type("Qwx half");
  tap(screen.getByText("Post"));
  await wait(500);
  expect(chosen()).toBe("Baner");
});

test("a town with no areas in our list says so, and tells the form", async () => {
  (fetchAwasioSuggestions as jest.Mock).mockResolvedValue({ data: [], pagination: { hasNextPage: false } });
  const loaded = jest.fn();
  render(<Areas onAreasLoaded={loaded} />);
  await wait(100);
  expect(loaded).toHaveBeenLastCalledWith("Brainerd", false);
  fireEvent.focus(screen.getByRole("textbox"));
  await wait(300);
  expect(screen.getByText(/no area names for Brainerd yet\. Type yours/)).toBeTruthy();
});
