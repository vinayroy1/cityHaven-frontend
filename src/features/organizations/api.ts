"use client";

import { createApi } from "@reduxjs/toolkit/query/react";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { KEEP_LIST } from "@/lib/api/dashboardCache";
import { baseQueryWithReauth } from "@/lib/api/baseQueryWithReauth";

export type OrganizationRole = "OWNER" | "ADMIN" | "MANAGER" | "AGENT" | "VIEWER";

export type Organization = {
  id: number;
  name: string;
  type?: string | null;
  logo?: string | null;
  address?: string | null;
  countryCode?: string | null;
  timezone?: string | null;
  verificationStatus?: "PENDING_REVIEW" | "VERIFIED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED" | null;
  verificationNotes?: string | null;
  verifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  role?: { id?: number; name?: OrganizationRole } | null;
  membershipId?: number;
  isDefault?: boolean;
};

export type OrganizationMember = {
  id: number;
  userId: number;
  organizationId: number;
  roleId?: number | null;
  isDefault?: boolean;
  createdAt?: string;
  updatedAt?: string;
  role?: { id?: number; name?: OrganizationRole; description?: string | null } | null;
  user?: {
    id: number;
    name?: string | null;
    email?: string | null;
    mobileNumber?: string | null;
    profilePhoto?: string | null;
  } | null;
};

export type CreateOrganizationPayload = {
  name: string;
  type?: string;
  logo?: string;
  address?: string;
  countryCode?: string;
};

export type AddOrganizationMemberPayload = {
  orgId: number | string;
  userId: number;
  role: OrganizationRole;
};

export type OrganizationInvitation = {
  id: number;
  organizationId: number;
  email?: string | null;
  mobileNumber?: string;
  roleName: Exclude<OrganizationRole, "OWNER">;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "REVOKED" | "EXPIRED" | string;
  expiresAt: string;
  createdAt: string;
  token?: string;
  emailSent?: boolean;
  invitedBy?: OrganizationMember["user"];
};

export type PublicOrganizationInvitation = {
  id: number;
  organizationId: number;
  email?: string | null;
  mobileNumber?: string | null;
  roleName: Exclude<OrganizationRole, "OWNER">;
  expiresAt: string;
  status: string;
  organization: {
    id: number;
    name: string;
    type?: string | null;
    logo?: string | null;
    address?: string | null;
  };
};

export type OrganizationActivity = {
  id: number;
  organizationId: number;
  action: string;
  details?: Record<string, unknown> | null;
  createdAt: string;
  actor?: OrganizationMember["user"];
};

export type OrganizationPropertySummary = {
  id: number;
  title?: string | null;
  status?: string | null;
  cityName?: string | null;
  locality?: string | null;
  createdAt?: string;
  media?: Array<{ id?: number; url?: string; type?: string | null }>;
  [key: string]: unknown;
};

export type InviteOrganizationMemberPayload = {
  orgId: number | string;
  email?: string;
  mobileNumber?: string;
  role: Exclude<OrganizationRole, "OWNER">;
};

export type UpdateOrganizationMemberPayload = {
  orgId: number | string;
  memberId: number | string;
  role: OrganizationRole;
};

const unwrap = <T>(response: { data?: T } | T): T => {
  if (response && typeof response === "object" && "data" in response) {
    return (response as { data?: T }).data as T;
  }
  return response as T;
};

export type OrgRegistrationType = "GSTIN" | "RERA" | "PAN" | "INCORPORATION" | "TRADE_LICENSE" | "OTHER";
export type OrgRegistration = {
  id: number;
  registrationType: OrgRegistrationType | string;
  number: string;
  status: "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";
  hasDocument: boolean;
  createdAt: string;
};

export const organizationsApi = createApi({
  reducerPath: "organizationsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["OrganizationRegistration", "Organization", "OrganizationMember", "OrganizationProperty", "OrganizationInvitation", "OrganizationActivity"],
  endpoints: (builder) => ({
    myOrganizations: builder.query<Organization[], void>({
      keepUnusedDataFor: KEEP_LIST,
      query: () => ({ url: API_ENDPOINTS.organizations.my, method: "GET" }),
      transformResponse: (response: { data?: Organization[] } | Organization[]) => unwrap<Organization[]>(response) ?? [],
      providesTags: ["Organization"],
    }),
    createOrganization: builder.mutation<Organization, CreateOrganizationPayload>({
      query: (body) => ({ url: API_ENDPOINTS.organizations.create, method: "POST", body }),
      transformResponse: (response: { data?: Organization } | Organization) => unwrap<Organization>(response),
      invalidatesTags: ["Organization"],
    }),
    updateOrganization: builder.mutation<Organization, { orgId: number | string } & Partial<Pick<Organization, "name" | "type" | "logo" | "address" | "countryCode">>>({
      query: ({ orgId, ...body }) => ({ url: API_ENDPOINTS.organizations.detail(orgId), method: "PATCH", body }),
      transformResponse: (response: { data?: Organization } | Organization) => unwrap<Organization>(response),
      invalidatesTags: ["Organization"],
    }),
    organizationRegistrations: builder.query<OrgRegistration[], number | string>({
      query: (orgId) => ({ url: API_ENDPOINTS.organizations.registration(orgId), method: "GET" }),
      transformResponse: (response: { data?: OrgRegistration[] } | OrgRegistration[]) => unwrap<OrgRegistration[]>(response) ?? [],
      providesTags: (_r, _e, orgId) => [{ type: "OrganizationRegistration", id: orgId }],
    }),
    presignOrganizationRegistration: builder.mutation<{ uploadUrl: string; key: string }, { orgId: number | string; fileName: string; contentType: string }>({
      query: ({ orgId, ...body }) => ({ url: API_ENDPOINTS.organizations.registrationPresign(orgId), method: "POST", body }),
      transformResponse: (response: { data?: { uploadUrl: string; key: string } }) => response.data as { uploadUrl: string; key: string },
    }),
    submitOrganizationRegistration: builder.mutation<OrgRegistration, { orgId: number | string; registrationType: OrgRegistrationType; number: string; documentKey?: string | null }>({
      query: ({ orgId, ...body }) => ({ url: API_ENDPOINTS.organizations.registration(orgId), method: "POST", body }),
      invalidatesTags: (_r, _e, a) => [{ type: "OrganizationRegistration", id: a.orgId }, "Organization"],
    }),
    removeOrganizationRegistration: builder.mutation<{ success: boolean }, { orgId: number | string; registrationId: number }>({
      query: ({ orgId, registrationId }) => ({ url: API_ENDPOINTS.organizations.registrationItem(orgId, registrationId), method: "DELETE" }),
      invalidatesTags: (_r, _e, a) => [{ type: "OrganizationRegistration", id: a.orgId }],
    }),
    archiveOrganization: builder.mutation<{ success?: boolean }, number | string>({
      query: (orgId) => ({ url: API_ENDPOINTS.organizations.detail(orgId), method: "DELETE" }),
      invalidatesTags: ["Organization"],
    }),
    organizationMembers: builder.query<OrganizationMember[], number | string>({
      keepUnusedDataFor: KEEP_LIST,
      query: (orgId) => ({ url: API_ENDPOINTS.organizations.members(orgId), method: "GET" }),
      transformResponse: (response: { data?: OrganizationMember[] } | OrganizationMember[]) =>
        unwrap<OrganizationMember[]>(response) ?? [],
      providesTags: (_result, _error, orgId) => [{ type: "OrganizationMember", id: orgId }],
    }),
    addOrganizationMember: builder.mutation<OrganizationMember, AddOrganizationMemberPayload>({
      query: ({ orgId, userId, role }) => ({
        url: API_ENDPOINTS.organizations.members(orgId),
        method: "POST",
        body: { userId, role },
      }),
      transformResponse: (response: { data?: OrganizationMember } | OrganizationMember) =>
        unwrap<OrganizationMember>(response),
      invalidatesTags: (_result, _error, args) => [{ type: "OrganizationMember", id: args.orgId }, "Organization"],
    }),
    updateOrganizationMember: builder.mutation<OrganizationMember, UpdateOrganizationMemberPayload>({
      query: ({ orgId, memberId, role }) => ({
        url: API_ENDPOINTS.organizations.member(orgId, memberId),
        method: "PATCH",
        body: { role },
      }),
      transformResponse: (response: { data?: OrganizationMember } | OrganizationMember) =>
        unwrap<OrganizationMember>(response),
      invalidatesTags: (_result, _error, args) => [{ type: "OrganizationMember", id: args.orgId }, "Organization"],
    }),
    removeOrganizationMember: builder.mutation<{ success?: boolean }, { orgId: number | string; memberId: number | string }>({
      query: ({ orgId, memberId }) => ({
        url: API_ENDPOINTS.organizations.member(orgId, memberId),
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, args) => [{ type: "OrganizationMember", id: args.orgId }, "Organization"],
    }),
    organizationProperties: builder.query<OrganizationPropertySummary[], number | string>({
      keepUnusedDataFor: KEEP_LIST,
      query: (orgId) => ({ url: API_ENDPOINTS.organizations.properties(orgId), method: "GET" }),
      transformResponse: (response: { data?: OrganizationPropertySummary[] } | OrganizationPropertySummary[]) =>
        unwrap<OrganizationPropertySummary[]>(response) ?? [],
      providesTags: (_result, _error, orgId) => [{ type: "OrganizationProperty", id: orgId }],
    }),
    organizationInvitations: builder.query<OrganizationInvitation[], number | string>({
      keepUnusedDataFor: KEEP_LIST,
      query: (orgId) => ({ url: API_ENDPOINTS.organizations.invitations(orgId), method: "GET" }),
      transformResponse: (response: { data?: OrganizationInvitation[] } | OrganizationInvitation[]) =>
        unwrap<OrganizationInvitation[]>(response) ?? [],
      providesTags: (_result, _error, orgId) => [{ type: "OrganizationInvitation", id: orgId }],
    }),
    inviteOrganizationMember: builder.mutation<OrganizationInvitation, InviteOrganizationMemberPayload>({
      query: ({ orgId, email, mobileNumber, role }) => ({
        url: API_ENDPOINTS.organizations.invitations(orgId),
        method: "POST",
        body: {
          email: email?.trim() ? email.trim() : undefined,
          mobileNumber: mobileNumber?.trim() ? mobileNumber.trim() : undefined,
          role,
        },
      }),
      transformResponse: (response: { data?: OrganizationInvitation } | OrganizationInvitation) =>
        unwrap<OrganizationInvitation>(response),
      invalidatesTags: (_result, _error, args) => [
        { type: "OrganizationInvitation", id: args.orgId },
        { type: "OrganizationActivity", id: args.orgId },
      ],
    }),
    revokeOrganizationInvitation: builder.mutation<OrganizationInvitation, { orgId: number | string; invitationId: number | string }>({
      query: ({ orgId, invitationId }) => ({ url: API_ENDPOINTS.organizations.invitation(orgId, invitationId), method: "DELETE" }),
      transformResponse: (response: { data?: OrganizationInvitation } | OrganizationInvitation) =>
        unwrap<OrganizationInvitation>(response),
      invalidatesTags: (_result, _error, args) => [
        { type: "OrganizationInvitation", id: args.orgId },
        { type: "OrganizationActivity", id: args.orgId },
      ],
    }),
    resendOrganizationInvitation: builder.mutation<OrganizationInvitation, { orgId: number | string; invitationId: number | string }>({
      query: ({ orgId, invitationId }) => ({ url: API_ENDPOINTS.organizations.resendInvitation(orgId, invitationId), method: "POST" }),
      transformResponse: (response: { data?: OrganizationInvitation } | OrganizationInvitation) =>
        unwrap<OrganizationInvitation>(response),
      invalidatesTags: (_result, _error, args) => [
        { type: "OrganizationInvitation", id: args.orgId },
        { type: "OrganizationActivity", id: args.orgId },
      ],
    }),
    transferOrganizationOwner: builder.mutation<OrganizationMember, { orgId: number | string; memberId: number | string }>({
      query: ({ orgId, memberId }) => ({ url: API_ENDPOINTS.organizations.transferOwner(orgId), method: "POST", body: { memberId: Number(memberId) } }),
      transformResponse: (response: { data?: OrganizationMember } | OrganizationMember) => unwrap<OrganizationMember>(response),
      invalidatesTags: (_result, _error, args) => [
        { type: "OrganizationMember", id: args.orgId },
        { type: "OrganizationActivity", id: args.orgId },
        "Organization",
      ],
    }),
    organizationActivity: builder.query<OrganizationActivity[], number | string>({
      keepUnusedDataFor: KEEP_LIST,
      query: (orgId) => ({ url: API_ENDPOINTS.organizations.activity(orgId), method: "GET" }),
      transformResponse: (response: { data?: OrganizationActivity[] } | OrganizationActivity[]) =>
        unwrap<OrganizationActivity[]>(response) ?? [],
      providesTags: (_result, _error, orgId) => [{ type: "OrganizationActivity", id: orgId }],
    }),
    getPublicOrganizationInvitation: builder.query<PublicOrganizationInvitation, string>({
      query: (token) => ({ url: API_ENDPOINTS.organizations.publicInvitation(token), method: "GET" }),
      transformResponse: (response: { data?: PublicOrganizationInvitation } | PublicOrganizationInvitation) =>
        unwrap<PublicOrganizationInvitation>(response),
    }),
    acceptOrganizationInvitation: builder.mutation<OrganizationMember, string>({
      query: (token) => ({ url: API_ENDPOINTS.organizations.acceptInvitation(token), method: "POST" }),
      transformResponse: (response: { data?: OrganizationMember } | OrganizationMember) => unwrap<OrganizationMember>(response),
      invalidatesTags: ["Organization"],
    }),
    rejectOrganizationInvitation: builder.mutation<OrganizationInvitation, string>({
      query: (token) => ({ url: API_ENDPOINTS.organizations.rejectInvitation(token), method: "POST" }),
      transformResponse: (response: { data?: OrganizationInvitation } | OrganizationInvitation) => unwrap<OrganizationInvitation>(response),
      invalidatesTags: ["Organization"],
    }),
  }),
});

export const {
  useMyOrganizationsQuery,
  useCreateOrganizationMutation,
  useUpdateOrganizationMutation,
  useArchiveOrganizationMutation,
  useOrganizationRegistrationsQuery,
  usePresignOrganizationRegistrationMutation,
  useSubmitOrganizationRegistrationMutation,
  useRemoveOrganizationRegistrationMutation,
  useOrganizationMembersQuery,
  useAddOrganizationMemberMutation,
  useUpdateOrganizationMemberMutation,
  useRemoveOrganizationMemberMutation,
  useOrganizationPropertiesQuery,
  useOrganizationInvitationsQuery,
  useInviteOrganizationMemberMutation,
  useRevokeOrganizationInvitationMutation,
  useResendOrganizationInvitationMutation,
  useTransferOrganizationOwnerMutation,
  useOrganizationActivityQuery,
  useGetPublicOrganizationInvitationQuery,
  useAcceptOrganizationInvitationMutation,
  useRejectOrganizationInvitationMutation,
} = organizationsApi;
