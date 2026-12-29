import { existsSync } from "fs";
import { join } from "path";
import { isListingFlowPath } from "@/lib/listingFormPath";
import { hasOwnPhoneHeader, isDashboardFormPath } from "@/lib/dashboardFormPath";
import { ACCOUNT_ITEMS, ACTIVITY_ITEMS, BUSINESS_ITEMS, CUSTOMER_ITEMS, DASHBOARD_HOME, dashboardItemFor, dashboardParent, LISTING_ITEMS } from "../dashboardNav";

const items = [DASHBOARD_HOME, ...CUSTOMER_ITEMS, ...LISTING_ITEMS, ...BUSINESS_ITEMS, ...ACTIVITY_ITEMS, ...ACCOUNT_ITEMS];

test("every menu item opens a page that exists, and is listed once", () => {
  expect(new Set(items.map((i) => i.href)).size).toBe(items.length);
  for (const i of items) {
    const dir = join(process.cwd(), "src/app", i.href);
    expect([i.href, existsSync(join(dir, "page.tsx")) || existsSync(join(dir, "(listings)/page.tsx"))]).toEqual([i.href, true]);
  }
});

test("back always goes up, so following it from anywhere reaches the dashboard", () => {
  expect(dashboardParent("/dashboard")).toBeNull();
  expect(dashboardParent("/dashboard/interior-profile/manage")?.href).toBe("/dashboard/interior-profile");
  expect(dashboardParent("/dashboard/interior-profile/manage/leads")?.href).toBe("/dashboard/interior-profile");
  expect(dashboardParent("/dashboard/stays/12")?.href).toBe("/dashboard/stays");
  expect(dashboardParent("/dashboard/unknown")?.href).toBe("/dashboard");
  for (const i of items.slice(1)) expect(dashboardParent(i.href)?.href).toBe("/dashboard");
});

test("a section stays highlighted on its inner pages, and similar names don't match", () => {
  expect(dashboardItemFor("/dashboard/properties/5")?.label).toBe("Properties");
  expect(dashboardItemFor("/dashboard/profile")?.label).toBe("My details");
});

test("only full-screen forms lose the bottom bar", () => {
  for (const p of ["/dashboard/interior-profile/setup", "/dashboard/stays/new", "/dashboard/stays/12"]) expect(isListingFlowPath(p)).toBe(true);
  for (const p of ["/dashboard/interior-profile", "/dashboard/interior-profile/manage", "/dashboard/construction-profile", "/dashboard/advisor-profile", "/dashboard/stays"]) expect(isListingFlowPath(p)).toBe(false);
  expect(isDashboardFormPath("/dashboard")).toBe(false);
  expect(hasOwnPhoneHeader("/dashboard/stays/new")).toBe(false);
});
