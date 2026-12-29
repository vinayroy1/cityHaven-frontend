"use client";

import { FRESHEN } from "@/lib/api/dashboardCache";
import React from "react";
import Link from "next/link";
import { BellRing, CalendarDays, ChevronRight, FileEdit, Inbox, type LucideIcon } from "lucide-react";
import { DashboardMenu } from "@/components/dashboard/DashboardMenu";
import { useWarmSection } from "@/components/dashboard/useWarmSection";
import { useDashboardMenu } from "@/components/dashboard/useDashboardMenu";
import { MyListingsPanel } from "@/components/myListings/MyListingsPanel";
import { useSignedIn } from "@/components/myListings/useSignedIn";
import { useMeQuery } from "@/features/auth/api";
import { useMyPropertiesQuery } from "@/features/propertyListing/api";
import { useGetMyFlatmateListingsQuery } from "@/features/flatmates/api";
import { useGetMyCreditsQuery } from "@/features/contactVerify/api";
import { useGetLeadInboxSummaryQuery } from "@/features/leads/api";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Tile({ label, value, href }: { label: string; value: React.ReactNode; href: string }) {
  return (
    <Link href={href} prefetch={href.startsWith("/dashboard")} className="rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-rose-300 sm:p-4 dark:border-slate-800 dark:bg-slate-900">
      <span className="block text-2xl font-bold text-slate-900 dark:text-white">{value}</span>
      <span className="mt-0.5 block text-[13px] font-medium text-slate-600 dark:text-slate-400">{label}</span>
    </Link>
  );
}

type Todo = { id: string; icon: LucideIcon; text: string; href: string };

/**
 * Dashboard home: numbers, what needs the person now, and their listings. Every section is in the side menu
 * on desktop; phones have no side menu, so the same menu is shown at the end of this page.
 */
export function DashboardClient() {
  const signedIn = useSignedIn();
  const skip = { skip: !signedIn };
  const { data: me } = useMeQuery(undefined, skip);
  const { data: properties } = useMyPropertiesQuery(undefined, { ...skip, ...FRESHEN });
  const { data: flatmates } = useGetMyFlatmateListingsQuery(undefined, { ...skip, ...FRESHEN });
  const { data: credits } = useGetMyCreditsQuery(undefined, skip);
  const { data: leads } = useGetLeadInboxSummaryQuery(undefined, { ...skip, ...FRESHEN });
  const menu = useDashboardMenu({ enabled: signedIn });
  const warm = useWarmSection();

  // Leads is where most people go next: fetch its lists once this page has had time to load its own.
  React.useEffect(() => {
    if (!signedIn) return;
    const id = window.setTimeout(() => warm("/dashboard/leads"), 1500);
    return () => window.clearTimeout(id);
  }, [signedIn, warm]);

  const [allListings, setAllListings] = React.useState(false);

  const propertyCount = properties && (Array.isArray(properties) ? properties.length : properties.items?.length ?? 0);
  const flatmateCount = flatmates && (Array.isArray(flatmates) ? flatmates.length : 0);
  const drafts = menu.listings.filter((l) => l.isDraft);
  const firstName = me?.name?.trim().split(/\s+/)[0];

  const todos: Todo[] = [];
  if (leads?.total) todos.push({ id: "leads", icon: Inbox, text: `${plural(leads.total, "new lead")} waiting for your reply`, href: "/dashboard/leads" });
  if (leads?.followUpsDue) todos.push({ id: "follow", icon: BellRing, text: `${plural(leads.followUpsDue, "follow-up")} due`, href: "/dashboard/leads" });
  if (leads?.upcomingVisits) todos.push({ id: "visits", icon: CalendarDays, text: plural(leads.upcomingVisits, "upcoming visit"), href: "/dashboard/leads" });
  if (drafts.length) todos.push({ id: "drafts", icon: FileEdit, text: drafts.length === 1 ? `Finish your listing: ${drafts[0].name}` : `${drafts.length} listings not finished yet`, href: drafts.length === 1 ? drafts[0].editHref : "#my-business-listings" });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-4 sm:gap-6 sm:px-6 sm:py-6">
      <h1 className="truncate text-2xl font-bold text-slate-900 dark:text-white">{firstName ? `Hello, ${firstName}` : "Dashboard"}</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="New leads" value={leads?.total ?? "–"} href="/dashboard/leads" />
        <Tile label="Properties" value={propertyCount ?? "–"} href="/dashboard/properties" />
        <Tile label="Flatmates & rooms" value={flatmateCount ?? "–"} href="/dashboard/flatmates" />
        <Tile label="Credits" value={credits?.data?.credits ?? "–"} href="/pricing" />
      </div>

      {todos.length > 0 && (
        <section aria-labelledby="todo">
          <h2 id="todo" className="mb-2 text-base font-bold text-slate-900 dark:text-white">Needs your attention</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {todos.map(({ id, icon: Icon, text, href }) => (
              <li key={id}>
                <Link href={href} prefetch={true} onClick={id === "drafts" ? () => setAllListings(true) : undefined} className="flex min-h-12 items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:text-rose-600 dark:text-slate-200">
                  <Icon aria-hidden className="h-[18px] w-[18px] shrink-0 text-rose-600" />
                  <span className="min-w-0 flex-1">{text}</span>
                  <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MyListingsPanel key={String(allListings)} showAll={allListings} />

      <section aria-label="All sections" className="lg:hidden">
        <DashboardMenu touch groups={menu.groups} more={menu.more} newLeads={menu.newLeads} />
      </section>
    </main>
  );
}
