import { act, render } from "@testing-library/react";
import { LISTING_TYPES, ListOnAwasioSheet } from "../ListOnAwasioSheet";

const prefetch = jest.fn();
const router = { prefetch, push: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/" }));

beforeEach(() => {
  jest.useFakeTimers();
  prefetch.mockClear();
});
afterEach(() => jest.useRealTimers());

test("opening the chooser preloads every listing form, the popular ones first", () => {
  render(<ListOnAwasioSheet open onOpenChange={() => {}} />);
  const popular = LISTING_TYPES.filter((t) => t.popular).map((t) => t.href);
  expect(prefetch.mock.calls.map((c) => c[0])).toEqual(popular);
  act(() => void jest.advanceTimersByTime(500));
  expect(new Set(prefetch.mock.calls.map((c) => c[0]))).toEqual(new Set(LISTING_TYPES.map((t) => t.href)));
});

test("nothing is preloaded while the chooser is closed", () => {
  render(<ListOnAwasioSheet open={false} onOpenChange={() => {}} />);
  act(() => void jest.advanceTimersByTime(500));
  expect(prefetch).not.toHaveBeenCalled();
});
