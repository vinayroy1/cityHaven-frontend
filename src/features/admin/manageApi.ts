/**
 * Admin "manage" APIs: search, open and fix records (listings, users, advisors, flatmates, stays, projects,
 * locations, KYC, credits, notifications, jobs). Every write takes an audited reason.
 */
import { APP_CONFIG } from "@/constants/app-config";
import { apiClient } from "@/lib/services/api/client";

const BASE = `${APP_CONFIG.API.BASE_URL}/v1/admin`;

function unwrap<T>(response: { data?: T } | T): T {
  return ((response as { data?: T })?.data ?? response) as T;
}

export function toQuery(params: object): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || v === "ALL") continue;
    qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditEntry {
  id: string;
  action: string;
  actorName: string;
  reason?: string | null;
  details?: { changes?: Record<string, { from: unknown; to: unknown }> } | null;
  createdAt: string;
}

// ---------------------------------------------------------------- listings

export type ListingStatus = "ACTIVE" | "INACTIVE" | "SOLD" | "RENTED" | "DRAFT" | "ARCHIVED";

export interface AdminListingItem {
  id: number;
  title: string;
  slug: string | null;
  listingType: string;
  resCom: string | null;
  price: number | null;
  cityName: string | null;
  locality: string;
  status: ListingStatus;
  qcStatus: string;
  deleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: { id: number; name: string | null; mobileNumber: string | null; email: string | null } | null;
  organization: { id: number; name: string } | null;
}

export interface AdminListingDetail extends AdminListingItem {
  description: string | null;
  deposit: number | null;
  maintenance: number | null;
  subLocality: string | null;
  societyOrProjectName: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  carpetArea: number | null;
  counts: { photos: number; leads: number; favorites: number };
  history: AuditEntry[];
}

export interface ListingListParams {
  q?: string;
  status?: ListingStatus | "ALL";
  qcStatus?: string;
  listingType?: string;
  city?: string;
  deleted?: "only" | "include";
  ownerId?: number;
  page?: number;
  pageSize?: number;
}

export type ListingEdit = Partial<
  Pick<
    AdminListingDetail,
    | "title"
    | "description"
    | "price"
    | "deposit"
    | "maintenance"
    | "cityName"
    | "subLocality"
    | "societyOrProjectName"
    | "bedrooms"
    | "bathrooms"
    | "carpetArea"
    | "status"
  >
>;

export const listingsApi = {
  list: async (p: ListingListParams) => unwrap(await apiClient.get<Page<AdminListingItem>>(`${BASE}/listings${toQuery(p)}`)),
  get: async (id: number) => unwrap(await apiClient.get<AdminListingDetail>(`${BASE}/listings/${id}`)),
  edit: async (id: number, body: ListingEdit & { reason: string }) =>
    unwrap(await apiClient.patch<AdminListingDetail>(`${BASE}/listings/${id}`, body)),
  reassign: async (id: number, ownerId: number, reason: string) =>
    unwrap(await apiClient.post<AdminListingDetail>(`${BASE}/listings/${id}/reassign`, { ownerId, reason })),
  remove: async (id: number, reason: string) => unwrap(await apiClient.post<AdminListingDetail>(`${BASE}/listings/${id}/delete`, { reason })),
  restore: async (id: number, reason: string) => unwrap(await apiClient.post<AdminListingDetail>(`${BASE}/listings/${id}/restore`, { reason })),
};

// ---------------------------------------------------------------- users

export interface AdminUserDetail {
  id: number;
  name: string | null;
  email: string | null;
  mobileNumber: string | null;
  countryCode: string | null;
  status: "ACTIVE" | "SUSPENDED" | "BLOCKED";
  statusReason: string | null;
  statusChangedAt: string | null;
  isStaff: boolean;
  role: string | null;
  emailVerifiedAt: string | null;
  pendingVerification: boolean;
  kycVerified: boolean;
  hasPassword: boolean;
  credits: number;
  signupSource: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  sessionsRevokedAt: string | null;
  counts: { listings: number; unlocks: number; leadsAsBuyer: number };
  organizations: { id: number; name: string }[];
  listings: { id: number; title: string; status: string; isDeleted: boolean; cityName: string | null; price: number | null; createdAt: string }[];
  ledger: { id: number; change: number; reason: string; note: string | null; createdAt: string }[];
  history: AuditEntry[];
}

export const usersAdminApi = {
  get: async (id: number) => unwrap(await apiClient.get<AdminUserDetail>(`${BASE}/users/${id}`)),
  edit: async (id: number, body: { name?: string; email?: string | null; mobileNumber?: string; reason: string }) =>
    unwrap(await apiClient.patch<AdminUserDetail>(`${BASE}/users/${id}`, body)),
  verifyEmail: async (id: number, reason: string) => unwrap(await apiClient.post<AdminUserDetail>(`${BASE}/users/${id}/verify-email`, { reason })),
  passwordReset: async (id: number, reason: string) => unwrap(await apiClient.post<{ sentTo: string }>(`${BASE}/users/${id}/password-reset`, { reason })),
  signOut: async (id: number, reason: string) => unwrap(await apiClient.post<AdminUserDetail>(`${BASE}/users/${id}/sign-out`, { reason })),
  credits: async (id: number, amount: number, reason: string) =>
    unwrap(await apiClient.post<AdminUserDetail>(`${BASE}/users/${id}/credits`, { amount, reason })),
  setStatus: async (id: number, status: "ACTIVE" | "SUSPENDED" | "BLOCKED", reason?: string) =>
    unwrap(await apiClient.patch(`${BASE}/users/${id}/status`, { status, reason })),
};

// ---------------------------------------------------------------- advisors

export interface AdminAdvisor {
  id: number;
  userId: number | null;
  slug: string;
  name: string;
  title: string | null;
  agency: string | null;
  bio: string | null;
  phone: string | null;
  email: string | null;
  cityName: string | null;
  primaryArea: string | null;
  experienceYears: number | null;
  reraId: string | null;
  reraVerified: boolean;
  badge: string | null;
  isHomepageFeatured: boolean;
  featuredOrder: number;
  availableForTours: boolean;
  rating: number | null;
  reviewCount: number | null;
  activePropertiesCount: number | null;
  countryCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAdvisorDetail extends AdminAdvisor {
  owner: { id: number; name: string | null; mobileNumber: string | null; email: string | null; accountStatus: string } | null;
  history: AuditEntry[];
}

export const advisorsAdminApi = {
  list: async (p: { q?: string; city?: string; rera?: string; featured?: string; page?: number; pageSize?: number }) =>
    unwrap(await apiClient.get<Page<AdminAdvisor>>(`${BASE}/advisors${toQuery(p)}`)),
  get: async (id: number) => unwrap(await apiClient.get<AdminAdvisorDetail>(`${BASE}/advisors/${id}`)),
  edit: async (id: number, body: Record<string, unknown>) => unwrap(await apiClient.patch<AdminAdvisorDetail>(`${BASE}/advisors/${id}`, body)),
};

// ---------------------------------------------------------------- KYC

export type KycStatus = "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";
export interface AdminKycDocument {
  id: number;
  userId: number;
  type: string;
  status: KycStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
  user: { id: number; name: string | null; email: string | null; mobileNumber: string | null; kycVerified: boolean };
}

const API_ROOT = `${APP_CONFIG.API.BASE_URL}/v1`;
export const kycAdminApi = {
  list: async (status?: KycStatus) => unwrap(await apiClient.get<AdminKycDocument[]>(`${API_ROOT}/admin/kyc/documents${toQuery({ status })}`)),
  viewUrl: async (id: number) => unwrap(await apiClient.get<{ url: string }>(`${API_ROOT}/admin/kyc/documents/${id}/url`)),
  review: async (id: number, status: KycStatus, rejectionReason?: string) =>
    unwrap(await apiClient.patch<AdminKycDocument>(`${API_ROOT}/admin/kyc/documents/${id}`, { status, ...(rejectionReason ? { rejectionReason } : {}) })),
};

// ---------------------------------------------------------------- history, money, exports

export interface AdminAuditRecord {
  id: string;
  actorId: number;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  details: unknown;
  createdAt: string;
}
type UserRef = { id: number; name: string | null; mobileNumber: string | null; email: string | null } | null;
export interface AdminTransaction {
  id: number;
  userId: number;
  amount: number;
  currencyCode: string | null;
  type: string;
  referenceId: string | null;
  description: string | null;
  createdAt: string;
  user: UserRef;
}
export interface AdminCreditEntry {
  id: number;
  userId: number | null;
  creditChange: number;
  reason: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
  user: UserRef;
}
export type HistoryParams = { q?: string; type?: string; targetType?: string; action?: string; from?: string; to?: string; page?: number; pageSize?: number };

export const recordsApi = {
  audit: async (p: HistoryParams) => unwrap(await apiClient.get<Page<AdminAuditRecord>>(`${BASE}/audit${toQuery(p)}`)),
  transactions: async (p: HistoryParams) =>
    unwrap(await apiClient.get<Page<AdminTransaction> & { totalAmount: number }>(`${BASE}/transactions${toQuery(p)}`)),
  creditLedger: async (p: HistoryParams) => unwrap(await apiClient.get<Page<AdminCreditEntry>>(`${BASE}/credit-ledger${toQuery(p)}`)),
};

export type ExportKind = "users" | "listings" | "transactions" | "credit-ledger" | "audit";

/** Download a CSV export (sent with the admin's token, saved by the browser). */
export async function downloadExport(kind: ExportKind, params: { q?: string; type?: string; from?: string; to?: string } = {}) {
  const blob = (await apiClient.get<Blob>(`${BASE}/export/${kind}${toQuery(params)}`, { responseType: "blob" })) as unknown as Blob;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `awasio-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------- notifications

export type NotifySegment = "all" | "listers" | "unverified" | "inactive_30d" | "new_7d";
export const notifyApi = {
  segments: async () =>
    unwrap(await apiClient.get<{ segments: Record<NotifySegment, { label: string; count: number }>; emailEnabled: boolean }>(`${BASE}/notifications/segments`)),
  send: async (body: { target: { userId: number } | { segment: NotifySegment }; title: string; body: string; link?: string; email: boolean; reason: string }) =>
    unwrap(await apiClient.post<{ recipients: number; email: string }>(`${BASE}/notifications/send`, body)),
};

export type BulkResult = { done: number; total: number; failed: { id: number; error?: string }[] };
export const bulkApi = {
  listings: async (body: { ids: number[]; action: "status" | "delete" | "restore"; status?: ListingStatus; reason: string }) =>
    unwrap(await apiClient.post<BulkResult>(`${BASE}/listings/bulk`, body)),
  userStatus: async (body: { ids: number[]; status: "ACTIVE" | "SUSPENDED" | "BLOCKED"; reason: string }) =>
    unwrap(await apiClient.post<BulkResult>(`${BASE}/users/bulk-status`, body)),
};

export const signupFollowUpApi = {
  markContacted: async (id: number, note: string) => unwrap(await apiClient.post(`${BASE}/signups/pending/${id}/contacted`, { note })),
};

// ---------------------------------------------------------------- system

export interface JobInfo {
  key: string;
  label: string;
  schedule: string;
  running: boolean;
  lastRun: { startedAt: string; finishedAt?: string; durationMs?: number; ok?: boolean; error?: string; trigger: string } | null;
}
export interface SystemStatus {
  services: {
    database: { ok: boolean; ms: number; error?: string };
    redis: { ok: boolean; ms: number; error?: string };
    search: { ok: boolean; ms: number; error?: string; indexedListings: number | null; dbListings: number; activeListings: number };
  };
  process: { uptimeSeconds: number; node: string; memoryMb: number; env: string };
  jobs: JobInfo[];
  reindex: { startedAt: string; finishedAt?: string; result?: { totalIndexed: number; totalFailed: number }; error?: string } | null;
}
export const systemApi = {
  status: async () => unwrap(await apiClient.get<SystemStatus>(`${BASE}/system`)),
  runJob: async (key: string) => unwrap(await apiClient.post<JobInfo["lastRun"]>(`${BASE}/system/jobs/${key}/run`)),
  reindex: async () => unwrap(await apiClient.post(`${BASE}/system/reindex`)),
};
