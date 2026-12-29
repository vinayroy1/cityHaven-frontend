"use client";

import { createApi } from "@reduxjs/toolkit/query/react";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { KEEP_LIST } from "@/lib/api/dashboardCache";
import { baseQueryWithReauth } from "@/lib/api/baseQueryWithReauth";

export type NotificationCategory = "LEADS" | "BILLING" | "LISTINGS" | "ACCOUNT" | "GENERAL";

export interface ApiNotification {
  id: number;
  userId?: number;
  type: string;
  category?: NotificationCategory;
  title: string;
  body: string;
  /** Internal path a click opens. */
  link?: string | null;
  priority?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form per type; the old page reads it directly
  data?: Record<string, any> | null;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationPage {
  items: ApiNotification[];
  nextCursor: number | null;
}

export interface UnreadCount {
  total: number;
  byCategory: Record<NotificationCategory, number>;
}

export interface NotificationPreferences {
  emailEnabled: boolean;
  categories: Array<{ category: NotificationCategory; push: boolean; email: boolean }>;
}

// API responses are { success, data }; older handlers return the payload bare.
const unwrap = <T,>(r: unknown): T | undefined =>
  (r && typeof r === "object" && "data" in r ? (r as { data: T }).data : (r as T)) ?? undefined;

export const notificationsApi = createApi({
  reducerPath: "notificationsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Notifications", "UnreadCount", "NotificationPrefs"],
  endpoints: (builder) => ({
    /** Legacy full list (newest 100). */
    getNotifications: builder.query<ApiNotification[], void>({
      keepUnusedDataFor: KEEP_LIST,
      query: () => ({ url: API_ENDPOINTS.notifications.list, method: "GET" }),
      transformResponse: (response: unknown) => {
        const list = unwrap<unknown>(response);
        return Array.isArray(list) ? (list as ApiNotification[]) : [];
      },
      providesTags: ["Notifications"],
    }),
    /** Cursor pages; the same args (category/unread) merge pages into one growing list. */
    getNotificationPage: builder.query<NotificationPage, { limit?: number; cursor?: number | null; category?: NotificationCategory; unread?: boolean }>({
      query: ({ limit = 20, cursor, category, unread }) => ({
        url: API_ENDPOINTS.notifications.list,
        method: "GET",
        params: { limit, ...(cursor ? { cursor } : {}), ...(category ? { category } : {}), ...(unread ? { unread: 1 } : {}) },
      }),
      transformResponse: (r: unknown) => unwrap<NotificationPage>(r) ?? { items: [], nextCursor: null },
      serializeQueryArgs: ({ queryArgs }) => `${queryArgs.category ?? "ALL"}:${queryArgs.unread ? 1 : 0}:${queryArgs.limit ?? 20}`,
      merge: (current, incoming, { arg }) => {
        if (!arg.cursor) return incoming;
        const seen = new Set(current.items.map((i) => i.id));
        current.items.push(...incoming.items.filter((i) => !seen.has(i.id)));
        current.nextCursor = incoming.nextCursor;
      },
      forceRefetch: ({ currentArg, previousArg }) => currentArg?.cursor !== previousArg?.cursor,
      providesTags: ["Notifications"],
    }),
    getUnreadCount: builder.query<UnreadCount, void>({
      query: () => ({ url: API_ENDPOINTS.notifications.unreadCount, method: "GET" }),
      transformResponse: (r: unknown) => unwrap<UnreadCount>(r) ?? ({ total: 0, byCategory: {} } as UnreadCount),
      providesTags: ["UnreadCount"],
    }),
    markNotificationRead: builder.mutation<{ success: boolean }, number | string>({
      query: (id) => ({ url: API_ENDPOINTS.notifications.markRead(id), method: "PATCH" }),
      invalidatesTags: ["Notifications", "UnreadCount"],
    }),
    markAllNotificationsRead: builder.mutation<{ success: boolean }, NotificationCategory | void>({
      query: (category) => ({
        url: API_ENDPOINTS.notifications.markAllRead,
        method: "PATCH",
        params: category ? { category } : undefined,
      }),
      invalidatesTags: ["Notifications", "UnreadCount"],
    }),
    getNotificationPreferences: builder.query<NotificationPreferences, void>({
      query: () => ({ url: API_ENDPOINTS.notifications.preferences, method: "GET" }),
      transformResponse: (r: unknown) => unwrap<NotificationPreferences>(r) as NotificationPreferences,
      providesTags: ["NotificationPrefs"],
    }),
    updateNotificationPreferences: builder.mutation<NotificationPreferences, NotificationPreferences["categories"]>({
      query: (categories) => ({ url: API_ENDPOINTS.notifications.preferences, method: "PUT", body: { categories } }),
      transformResponse: (r: unknown) => unwrap<NotificationPreferences>(r) as NotificationPreferences,
      invalidatesTags: ["NotificationPrefs"],
    }),
  }),
});

export const {
  useGetNotificationsQuery,
  useGetNotificationPageQuery,
  useGetUnreadCountQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useGetNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
} = notificationsApi;
