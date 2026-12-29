import type { Metadata } from "next";
import { DashboardClient } from "./components/DashboardClient";

// Private page: robots and canonical come from the dashboard layout.
export const metadata: Metadata = { title: { absolute: "Dashboard | Awasio" } };

export default function DashboardPage() {
  return <DashboardClient />;
}
