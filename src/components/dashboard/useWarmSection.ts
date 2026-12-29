"use client";

import { useCallback } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/store/store";
import { documentsApi } from "@/features/documents/api";
import { flatmatesApi } from "@/features/flatmates/api";
import { interiorsApi } from "@/features/interiors/api";
import { leadsApi } from "@/features/leads/api";
import { notificationsApi } from "@/features/notifications/api";
import { organizationsApi } from "@/features/organizations/api";
import { propertyListingApi } from "@/features/propertyListing/api";
import { FRESHEN } from "@/lib/api/dashboardCache";

/** What the Leads page asks for; the page and the early load must use the same values to share one copy. */
export const LEADS_ARGS = { pageSize: 100 };
export const INTERIOR_LEADS_ARGS = { scope: "all" as const, limit: 50 };

const older = { ifOlderThan: FRESHEN.refetchOnMountOrArgChange };

/** Starts loading a section's lists before its page opens (pointer over the link, finger down). */
export function useWarmSection() {
  const dispatch = useDispatch<AppDispatch>();
  return useCallback(
    (href: string) => {
      switch (href) {
        case "/dashboard/leads":
          dispatch(leadsApi.util.prefetch("getAssignedLeads", LEADS_ARGS, older));
          dispatch(leadsApi.util.prefetch("getMyResponseStats", undefined, older));
          dispatch(leadsApi.util.prefetch("getMyVisits", undefined, older));
          dispatch(flatmatesApi.util.prefetch("getMyFlatmateInterests", undefined, older));
          dispatch(interiorsApi.util.prefetch("getMyInteriorInquiries", INTERIOR_LEADS_ARGS, older));
          break;
        case "/dashboard/properties":
          dispatch(propertyListingApi.util.prefetch("myProperties", undefined, older));
          break;
        case "/dashboard/flatmates":
          dispatch(flatmatesApi.util.prefetch("getMyFlatmateListings", undefined, older));
          dispatch(flatmatesApi.util.prefetch("getMyFlatmateInterests", undefined, older));
          break;
        case "/dashboard/notifications":
          dispatch(notificationsApi.util.prefetch("getNotifications", undefined, older));
          break;
        case "/dashboard/favorites":
          dispatch(propertyListingApi.util.prefetch("myFavorites", undefined, older));
          break;
        case "/dashboard/documents":
          dispatch(documentsApi.util.prefetch("getMyDocuments", undefined, older));
          dispatch(documentsApi.util.prefetch("getDocumentStats", undefined, older));
          break;
        case "/dashboard/organization":
          dispatch(organizationsApi.util.prefetch("myOrganizations", undefined, older));
          break;
      }
    },
    [dispatch],
  );
}
