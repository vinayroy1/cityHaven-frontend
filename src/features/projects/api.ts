"use client";

import { formatPossession } from "@/lib/projects/possession";
import { createApi } from "@reduxjs/toolkit/query/react";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { baseQueryWithReauth } from "@/lib/api/baseQueryWithReauth";
import type {
  CreateProjectInput,
  ProjectInquiryInput,
  ProjectListing,
  ProjectSearchParams,
  ProjectSearchResponse,
  UpdateProjectInput,
} from "@/types/project.types";

type ApiEnvelope<T> = { success: boolean; data: T; message?: string };

const queryString = (params?: ProjectSearchParams) => {
  const query = new URLSearchParams();
  if (!params) return "";
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
};

export function normalizeProject(raw: any): ProjectListing {
  if (!raw) return raw;
  const cityName =
    raw.cityName ||
    (typeof raw.city === "object" && raw.city ? raw.city.name : raw.city) ||
    "";
  return {
    ...raw,
    city: cityName,
    cityName,
    configurations: Array.isArray(raw.configurations) ? raw.configurations : [],
    amenities: Array.isArray(raw.amenities) ? raw.amenities : [],
    highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
    images: Array.isArray(raw.images) ? raw.images : [],
    salesPhone: raw.salesPhone || "",
    salesEmail: raw.salesEmail || "",
    possessionDate: formatPossession(raw.possessionDate) || "Ready to Move",
    priceMin: Number(raw.priceMin) || 0,
    priceMax: Number(raw.priceMax) || 0,
  };
}

export const projectsApi = createApi({
  reducerPath: "projectsApi",
  baseQuery: baseQueryWithReauth,
  keepUnusedDataFor: 300, // Cache project queries for 5 minutes
  tagTypes: ["Project", "ProjectList", "MyProjects"],
  endpoints: (builder) => ({
    searchProjects: builder.query<ProjectSearchResponse, ProjectSearchParams | void>({
      query: (params) => {
        const qs = queryString(params || undefined);
        return { url: `${API_ENDPOINTS.projects.search}${qs ? `?${qs}` : ""}`, method: "GET" };
      },
      transformResponse: (response: ApiEnvelope<ProjectSearchResponse>) => {
        const data = response?.data;
        if (data && Array.isArray(data.items)) {
          return {
            ...data,
            items: data.items.map(normalizeProject),
          };
        }
        return data;
      },
      // One cache entry per filter set: page 2+ is appended to it, page 1 replaces it.
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page: _page, ...filters } = (queryArgs || {}) as ProjectSearchParams;
        void _page;
        return `${endpointName}(${JSON.stringify(filters, Object.keys(filters).sort())})`;
      },
      merge: (current, incoming, { arg }) => {
        const page = (arg as ProjectSearchParams | undefined)?.page ?? 1;
        if (page <= 1 || !current?.items) return incoming;
        const seen = new Set(current.items.map((item) => item.id));
        return { ...incoming, items: [...current.items, ...incoming.items.filter((item) => !seen.has(item.id))] };
      },
      forceRefetch: ({ currentArg, previousArg }) =>
        (currentArg as ProjectSearchParams | undefined)?.page !== (previousArg as ProjectSearchParams | undefined)?.page,
      providesTags: ["ProjectList"],
    }),
    getProject: builder.query<ProjectListing, string>({
      query: (slug) => ({ url: API_ENDPOINTS.projects.detail(slug), method: "GET" }),
      transformResponse: (response: ApiEnvelope<ProjectListing>) => normalizeProject(response?.data),
      providesTags: (_result, _error, slug) => [{ type: "Project", id: slug }],
    }),
    getMyProjects: builder.query<ProjectListing[], void>({
      query: () => ({ url: API_ENDPOINTS.projects.my, method: "GET" }),
      transformResponse: (response: ApiEnvelope<ProjectListing[]>) =>
        (response?.data || []).map(normalizeProject),
      providesTags: ["MyProjects"],
    }),
    createProject: builder.mutation<ProjectListing, CreateProjectInput>({
      query: (body) => ({ url: API_ENDPOINTS.projects.create, method: "POST", body }),
      transformResponse: (response: ApiEnvelope<ProjectListing>) => response.data,
      invalidatesTags: ["ProjectList", "MyProjects"],
    }),
    updateProject: builder.mutation<ProjectListing, { id: string; data: UpdateProjectInput }>({
      query: ({ id, data }) => ({ url: API_ENDPOINTS.projects.update(id), method: "PATCH", body: data }),
      transformResponse: (response: ApiEnvelope<ProjectListing>) => response.data,
      invalidatesTags: (_result, _error, { id }) => ["ProjectList", "MyProjects", { type: "Project", id }],
    }),
    archiveProject: builder.mutation<void, string>({
      query: (id) => ({ url: API_ENDPOINTS.projects.archive(id), method: "DELETE" }),
      invalidatesTags: ["ProjectList", "MyProjects"],
    }),
    revealProjectContact: builder.mutation<{ salesPhone: string | null; salesPhones?: string[]; salesEmail: string | null }, string | number>({
      query: (id) => ({ url: API_ENDPOINTS.projects.contact(id), method: "POST" }),
      transformResponse: (response: ApiEnvelope<{ salesPhone: string | null; salesPhones?: string[]; salesEmail: string | null }>) => response.data,
    }),
    requestProjectCallback: builder.mutation<void, string | number>({
      query: (id) => ({ url: API_ENDPOINTS.projects.callback(id), method: "POST" }),
    }),
    createProjectInquiry: builder.mutation<void, { projectId: string; data: ProjectInquiryInput }>({
      query: ({ projectId, data }) => ({ url: API_ENDPOINTS.projects.inquiry(projectId), method: "POST", body: data }),
    }),
    getProjectMediaUploadUrl: builder.mutation<
      { uploadUrl: string; publicUrl: string; key: string },
      { fileName: string; contentType: string; subFolder: "photos" | "brochures" }
    >({
      query: (body) => ({ url: API_ENDPOINTS.projects.presignMediaUpload, method: "POST", body }),
      transformResponse: (response: ApiEnvelope<{ uploadUrl: string; publicUrl: string; key: string }>) => response.data,
    }),
  }),
});

export const {
  useSearchProjectsQuery,
  useGetProjectQuery,
  useGetMyProjectsQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useArchiveProjectMutation,
  useCreateProjectInquiryMutation,
  useRevealProjectContactMutation,
  useRequestProjectCallbackMutation,
  useGetProjectMediaUploadUrlMutation,
} = projectsApi;
