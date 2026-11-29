"use client";

import { configureStore, isFulfilled, type Middleware } from "@reduxjs/toolkit";
import { notifyCreditsChanged } from "@/lib/creditsEvents";
import { revalidatePublic, sectionForReducer } from "@/lib/revalidatePublic";
import {
  propertyListingReducer,
  propertyListingApi,
} from "@/features/propertyListing";
import { authApi } from "@/features/auth/api";
import { contactVerifyApi } from "@/features/contactVerify/api";
import { organizationsApi } from "@/features/organizations/api";
import { advisorsApi } from "@/features/advisors/api";
import { flatmatesApi } from "@/features/flatmates/api";
import { projectsApi } from "@/features/projects/api";
import { blogApi } from "@/features/blog/api";
import { locationsApi } from "@/features/locations/api";
import locationsReducer from "@/features/locations/slice";
import { leadsApi } from "@/features/leads/api";
import { documentsApi } from "@/features/documents/api";
import { notificationsApi } from "@/features/notifications/api";
import { messagingApi } from "@/features/messaging/api";
import { interiorsApi } from "@/features/interiors/api";
import { constructionApi } from "@/features/construction/api";
import { architectApi } from "@/features/architect/api";
import { panditApi } from "@/features/pandit/api";

// After a successful RTK Query mutation in a public section, expire that section's ISR pages (see lib/revalidatePublic).
const revalidateOnMutation: Middleware = () => (next) => (action) => {
  if (isFulfilled(action)) {
    const a = action as { type: string; meta?: { arg?: { type?: string } } };
    if (a.meta?.arg?.type === "mutation")
      revalidatePublic(sectionForReducer(a.type.split("/")[0]));
  }
  return next(action);
};

// Credits are spent by mutations in many feature APIs (reveal / unlock a contact), and only
// contactVerifyApi owns the "Credits" cache. Refresh the balance after any of them succeeds.
const SPENDS_CREDITS = /reveal|unlock/i;
const refreshCreditsOnSpend: Middleware = (api) => (next) => (action) => {
  const result = next(action);
  if (isFulfilled(action)) {
    const a = action as {
      type: string;
      meta?: { arg?: { type?: string; endpointName?: string } };
    };
    if (
      a.meta?.arg?.type === "mutation" &&
      SPENDS_CREDITS.test(a.meta.arg.endpointName ?? "") &&
      !a.type.startsWith(contactVerifyApi.reducerPath)
    ) {
      api.dispatch(
        contactVerifyApi.util.invalidateTags(["Credits", "BillingSummary"]),
      );
    }
  }
  return result;
};

/** Every RTK Query API, so a change of signed-in user can drop all per-user cache at once. */
export const ALL_APIS = [
  propertyListingApi,
  authApi,
  contactVerifyApi,
  organizationsApi,
  advisorsApi,
  flatmatesApi,
  projectsApi,
  interiorsApi,
  constructionApi,
  architectApi,
  panditApi,
  blogApi,
  locationsApi,
  leadsApi,
  documentsApi,
  notificationsApi,
  messagingApi,
] as const;

export const makeStore = () =>
  configureStore({
    reducer: {
      propertyListing: propertyListingReducer,
      locations: locationsReducer,
      [propertyListingApi.reducerPath]: propertyListingApi.reducer,
      [authApi.reducerPath]: authApi.reducer,
      [contactVerifyApi.reducerPath]: contactVerifyApi.reducer,
      [organizationsApi.reducerPath]: organizationsApi.reducer,
      [advisorsApi.reducerPath]: advisorsApi.reducer,
      [flatmatesApi.reducerPath]: flatmatesApi.reducer,
      [projectsApi.reducerPath]: projectsApi.reducer,
      [interiorsApi.reducerPath]: interiorsApi.reducer,
      [constructionApi.reducerPath]: constructionApi.reducer,
      [architectApi.reducerPath]: architectApi.reducer,
      [panditApi.reducerPath]: panditApi.reducer,
      [blogApi.reducerPath]: blogApi.reducer,
      [locationsApi.reducerPath]: locationsApi.reducer,
      [leadsApi.reducerPath]: leadsApi.reducer,
      [documentsApi.reducerPath]: documentsApi.reducer,
      [notificationsApi.reducerPath]: notificationsApi.reducer,
      [messagingApi.reducerPath]: messagingApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(
        propertyListingApi.middleware,
        authApi.middleware,
        contactVerifyApi.middleware,
        organizationsApi.middleware,
        advisorsApi.middleware,
        flatmatesApi.middleware,
        projectsApi.middleware,
        interiorsApi.middleware,
        constructionApi.middleware,
        architectApi.middleware,
        panditApi.middleware,
        blogApi.middleware,
        locationsApi.middleware,
        leadsApi.middleware,
        documentsApi.middleware,
        notificationsApi.middleware,
        messagingApi.middleware,
        revalidateOnMutation,
        refreshCreditsOnSpend,
      ),
    devTools: true,
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

export const selectPropertyListing = (state: RootState) =>
  state.propertyListing;
