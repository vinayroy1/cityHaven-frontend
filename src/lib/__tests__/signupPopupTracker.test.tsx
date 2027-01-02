import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QuickSignupModal } from "@/components/auth/QuickSignupModal";
import { useListingFunnel } from "@/lib/listingFunnel";
import { requestListingSignup } from "@/lib/quickSignup";
import { withoutPersonalDetails } from "@/lib/signupPopupTracker";

jest.mock("next/navigation", () => ({ usePathname: () => "/post-property-free", useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/lib/country/useCountry", () => ({ useCountryCode: () => "IN" }));
jest.mock("@/features/billing/useActionPrice", () => ({ useActionPrice: () => ({ credits: 20 }) }));
jest.mock("@/features/billing/useQuickSignupCredits", () => ({ useQuickSignupCredits: () => ({ starter: 25, extraText: "975", totalText: "1,000" }) }));

type Row = { event: string; data?: Record<string, unknown> };
let sent: Row[] = [];
let raw = "";
let answers: { ok: boolean; body: unknown }[] = [];
const popup = () => sent.filter((e) => e.event === "signup_popup").map((e) => e.data!);
const actions = () => popup().map((d) => `${d.screen}:${d.action}${d.field ? `:${d.field}` : ""}`);
const flush = () => act(async () => void (await jest.advanceTimersByTimeAsync(3100)));
const type = (box: string, value: string) => fireEvent.input(document.querySelector(`[data-field="${box}"]`)!, { target: { value } });
const press = (name: RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

function Form() {
  useListingFunnel("property", { steps: ["Location"], stepIndex: 0 });
  return null;
}
async function openPopup(withForm = true) {
  render(<>{withForm && <Form />}<QuickSignupModal /></>);
  await act(async () => void requestListingSignup("your listing", "/login", undefined, true));
  await act(async () => void (await jest.advanceTimersByTimeAsync(500))); // taps in the first moment are ignored
}

beforeEach(() => {
  Element.prototype.scrollIntoView = jest.fn(); // not in jsdom
  jest.useFakeTimers();
  sent = [];
  raw = "";
  answers = [];
  localStorage.clear();
  sessionStorage.clear();
  global.fetch = jest.fn(async (url: string, init: { body: string }) => {
    if (String(url).includes("listing-events")) {
      raw += init.body;
      sent.push(...JSON.parse(init.body).events);
      return {};
    }
    const a = answers.shift()!;
    return { ok: a.ok, json: async () => a.body };
  }) as unknown as typeof fetch;
});
afterEach(() => jest.useRealTimers());

test("typing, an error, then closing: each recorded, nothing typed is sent", async () => {
  await openPopup();
  type("name", "Asha Verma");
  type("name", "Asha Vermaa");
  await press(/post my listing/i);
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: "Close" })[1]));
  await flush();
  expect(actions()).toEqual(["signup:shown", "signup:typing:name", "signup:submit", "signup:error", "signup:closed"]);
  expect(popup().at(-1)).toMatchObject({ filled: ["name"], seconds: 1 });
  expect(raw).not.toMatch(/asha/i);
});

test("full signup to the code: outcomes recorded, no name, number, email, password or code in what is sent", async () => {
  const user = { id: 1, name: "Asha Verma", pendingVerification: true };
  answers = [
    { ok: true, body: { data: { accessToken: "a", refreshToken: "b", user, isNewUser: true, verifyCodeSentTo: "asha@example.com" } } },
    { ok: false, body: { message: "Wrong code for asha@example.com / 98765 43210. Ask for a new code." } },
  ];
  await openPopup();
  type("name", "Asha Verma");
  type("mobile", "9876543210");
  type("email", "asha@example.com");
  type("password", "s3cret-pass");
  await press(/post my listing/i);
  type("code", "482913");
  await press(/verify & post/i);
  await flush();
  expect(actions()).toEqual([
    "signup:shown", "signup:typing:name", "signup:typing:mobile", "signup:typing:email", "signup:typing:password", "signup:submit", "signup:account_created",
    "verify:shown", "verify:typing:code", "verify:submit", "verify:error",
  ]);
  expect(raw).not.toMatch(/asha|98765|s3cret|482913/i);
});

test("leaving the page with the popup open", async () => {
  await openPopup();
  await act(async () => void window.dispatchEvent(new Event("pagehide")));
  expect(actions()).toEqual(["signup:shown", "signup:left_page"]);
});

test("no listing form on the page: nothing is recorded", async () => {
  await openPopup(false);
  type("name", "Asha");
  await flush();
  expect(sent).toEqual([]);
});

test("messages lose emails and numbers", () => {
  expect(withoutPersonalDetails("Code sent to a.b@x.in or +91 98765-43210")).toBe("Code sent to … or …");
  expect(withoutPersonalDetails("Choose a password of at least 6 characters.")).toBe("Choose a password of at least 6 characters.");
});

test("every empty box is marked at once and the first one gets the cursor; a mark goes when its box is filled", async () => {
  await openPopup();
  type("name", "Asha Verma");
  await press(/post my listing/i);
  const marked = () => [...document.querySelectorAll('[aria-invalid="true"]')].map((el) => (el as HTMLElement).dataset.field);
  expect(marked()).toEqual(["mobile", "email", "password"]);
  expect(screen.getAllByRole("alert")).toHaveLength(3);
  expect((document.activeElement as HTMLElement).dataset.field).toBe("mobile");
  type("email", "a");
  expect(marked()).toEqual(["mobile", "password"]);
});

test("the phone keyboard's Next goes to the next box instead of sending a half-filled form", async () => {
  await openPopup();
  const box = (f: string) => document.querySelector<HTMLInputElement>(`[data-field="${f}"]`)!;
  box("name").focus();
  fireEvent.keyDown(box("name"), { key: "Enter" });
  expect(document.activeElement).toBe(box("mobile"));
  fireEvent.keyDown(box("email"), { key: "Enter" });
  expect(document.activeElement).toBe(box("password"));
  expect(screen.queryAllByRole("alert")).toHaveLength(0);
});

test("a tap in the first moment after the popup opens does nothing", async () => {
  render(<><Form /><QuickSignupModal /></>);
  await act(async () => void requestListingSignup("your listing", "/login", undefined, true));
  await press(/post my listing/i);
  expect(screen.queryAllByRole("alert")).toHaveLength(0);
});
