"use client";

import { useMemo } from "react";
import { isPathOn } from "@/config/featurePages";
import { useGetLeadInboxSummaryQuery } from "@/features/leads/api";
import { useGetMyAdvisorProfileQuery } from "@/features/advisors/api";
import { useCountryCode } from "@/lib/country/useCountry";
import { useMyBusinessListings } from "@/components/myListings/useMyBusinessListings";
import { ACCOUNT_ITEMS, ACTIVITY_ITEMS, BUSINESS_ITEMS, CUSTOMER_ITEMS, LISTING_ITEMS, type DashboardGroup, type DashboardItem } from "./dashboardNav";

/** The dashboard sections for this person and country. `enabled` false makes no requests. */
export function useDashboardMenu({ enabled }: { enabled: boolean }) {
  const country = useCountryCode();
  const { data: summary } = useGetLeadInboxSummaryQuery(undefined, { skip: !enabled });
  const { listings } = useMyBusinessListings({ enabled });
  // Answers "not found" for people who are not agents.
  const { data: agent } = useGetMyAdvisorProfileQuery(undefined, { skip: !enabled });
  const isAgent = !!agent?.id;
  const newLeads = summary?.total ?? 0;

  const { groups, more } = useMemo(() => {
    const owned = new Set<DashboardItem["kind"]>(listings.map((l) => l.kind));
    if (isAgent) owned.add("advisor");
    const isOwned = (i: DashboardItem) => !!i.kind && owned.has(i.kind);
    // Something the person already has always stays reachable, whatever country the site is set to.
    const shown = (i: DashboardItem) => isOwned(i) || !i.feature || isPathOn(i.feature, country);
    const groups: DashboardGroup[] = [
      { title: "Customers", items: CUSTOMER_ITEMS },
      { title: "My listings", items: [...LISTING_ITEMS.filter(shown), ...BUSINESS_ITEMS.filter(isOwned)] },
      { title: "Saved & enquiries", items: ACTIVITY_ITEMS },
      { title: "Account", items: ACCOUNT_ITEMS },
    ];
    return { groups, more: BUSINESS_ITEMS.filter((i) => !isOwned(i) && shown(i)) };
  }, [listings, isAgent, country]);

  return { groups, more, newLeads, listings };
}

export const countLabel = (n: number) => (n > 99 ? "99+" : String(n));
