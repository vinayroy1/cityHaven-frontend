import React from "react";
import { render, screen } from "@testing-library/react";
import { MyListingsMenuRows, MyListingsPanel } from "../MyListingsPanel";
import { OwnerEditBar } from "../OwnerEditBar";

const answers: Record<string, unknown[]> = {};
const asked: string[] = [];
const mockQuery = (kind: string) => (_: unknown, o: { skip: boolean }) => {
  if (o.skip) return {};
  asked.push(kind);
  return { currentData: answers[kind] };
};
jest.mock("@/features/interiors/api", () => ({ useGetMyInteriorListingsQuery: (a: unknown, o: { skip: boolean }) => mockQuery("interior")(a, o) }));
jest.mock("@/features/construction/api", () => ({ useMyConstructionListQuery: (a: unknown, o: { skip: boolean }) => mockQuery("construction")(a, o) }));
jest.mock("@/features/architect/api", () => ({ useMyArchitectListQuery: (a: unknown, o: { skip: boolean }) => mockQuery("architect")(a, o) }));
jest.mock("@/features/pandit/api", () => ({ useMyPanditListQuery: (a: unknown, o: { skip: boolean }) => mockQuery("pandit")(a, o) }));

beforeEach(() => {
  asked.length = 0;
  for (const k of Object.keys(answers)) delete answers[k];
  localStorage.setItem("awasio_access_token", "t");
  answers.interior = [
    { id: 687, slug: "edge", businessName: "Edge Spot", status: "DRAFT", primaryCity: "Pune" },
    { id: 712, slug: "aakar", businessName: "Aakar Kriti", status: "PUBLISHED", isPublished: true, primaryCity: "Pune" },
    { id: 713, slug: "old", businessName: "Old one", status: "ARCHIVED", primaryCity: "Pune" },
  ];
  answers.construction = [{ id: 5, slug: "bk", businessName: "BK Builders", status: "PUBLISHED", city: "Pune" }];
});

const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

test("every listing gets an Edit button to its own edit page; drafts continue the setup", () => {
  render(<MyListingsPanel />);
  expect(href("Edit Aakar Kriti")).toBe("/dashboard/interior-profile/manage/identity?profileId=712");
  expect(href("Finish Edge Spot")).toBe("/dashboard/interior-profile/setup?profileId=687");
  expect(href("Edit BK Builders")).toBe("/dashboard/construction-profile?id=5&tab=edit");
  expect(screen.queryByText("Old one")).toBeNull();
  expect(screen.getAllByRole("listitem")[2].textContent).toContain("Edge Spot");
});

test("nothing for people without a business listing, and no requests when signed out", () => {
  answers.interior = [];
  answers.construction = [];
  const { container, unmount } = render(<MyListingsPanel />);
  expect(container.innerHTML).toBe("");
  unmount();
  asked.length = 0;
  localStorage.clear();
  render(<MyListingsPanel />);
  expect(asked).toEqual([]);
});

test("a public page shows Edit to its owner only, asking about that type only", () => {
  const { unmount } = render(<OwnerEditBar kind="interior" slug="aakar" />);
  expect(href("Edit listing")).toContain("profileId=712");
  expect(new Set(asked)).toEqual(new Set(["interior"]));
  unmount();
  const other = render(<OwnerEditBar kind="interior" slug="someone-else" />);
  expect(other.container.innerHTML).toBe("");
});

test("menus show four listings with Edit, then a link to all of them", () => {
  const listings = Array.from({ length: 5 }, (_, i) => ({ key: `k${i}`, kind: "interior" as const, kindLabel: "Interiors", slug: `s${i}`, name: `Studio ${i}`, status: "PUBLISHED", image: null, isDraft: false, isLive: true, editHref: `/e/${i}`, manageHref: `/m/${i}`, viewHref: null }));
  render(<MyListingsMenuRows listings={listings} />);
  expect(href("Edit Studio 3")).toBe("/e/3");
  expect(screen.queryByText("Studio 4")).toBeNull();
  expect(href("See all 5 listings")).toBe("/dashboard");
});
