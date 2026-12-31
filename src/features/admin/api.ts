import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { apiClient } from "@/lib/services/api/client";
import type {
  AdminAuditLog,
  AdminBillingOrder,
  AdminContactUnlockTrace,
  AdminDisputeCase,
  AdminFraudAlert,
  AdminGovernanceSettings,
  AdminRefundCase,
  AdminDocumentQcItem,
  DisputeStatus,
  OrgVerificationItem,
  OrgVerificationStatus,
  PropertyQcItem,
  PropertyQcStatus,
  StaffRole,
  StaffUser,
  UserListPage,
  AdminBadgeCounts,
  AdminDashboard,
  UserListParams,
} from "./types";

/** Interior profile as returned by GET /admin/interiors (full profile + owner + readiness). */
export type AdminArchitectItem = import("@/features/architect/types").ArchitectProfile & {
  owner?: { id: number; name?: string | null; email?: string | null; mobileNumber?: string | null };
  readiness?: { canSubmit: boolean; pct: number; items: { id: string; label: string; required: boolean; done: boolean }[] };
};

export type AdminConstructionItem = import("@/features/construction/types").ConstructionProfile & {
  owner?: { id: number; name?: string | null; email?: string | null; mobileNumber?: string | null };
  readiness?: { canSubmit: boolean; pct: number; items: { id: string; label: string; required: boolean; done: boolean }[] };
};

export type AdminPanditItem = import("@/features/pandit/types").PanditProfile & {
  owner?: { id: number; name?: string | null; email?: string | null; mobileNumber?: string | null };
  readiness?: { canSubmit: boolean; pct: number; items: { id: string; label: string; required: boolean; done: boolean }[] };
};

export type AdminInteriorItem = import("@/types/interior.types").InteriorProfile & {
  owner?: { id: number; name?: string | null; email?: string | null; mobileNumber?: string | null };
  readiness?: { canSubmit: boolean; canPublish: boolean; pct: number; items: { id: string; label: string; done: boolean; level: string }[] };
  lastSubmittedAt?: string | null;
  reviewNotes?: string | null;
};

function unwrap<T>(response: { data?: T } | T): T {
  return (response as any)?.data ?? (response as T);
}

export type AssistedSessionResponse = {
  token: string;
  expiresIn: string;
  owner: { id: number; name: string | null; email: string | null; mobileNumber: string; isNew: boolean };
};

/** A locality someone typed by hand on a listing form, waiting to be added to the list. */
export type AdminLocalityRequest = {
  id: number;
  name: string;
  cityName: string;
  stateName: string | null;
  countryCode: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  timesAsked: number;
  lastPath: string | null;
  userId: number | null;
  reviewNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  lastAskedAt: string;
  locality: { id: number; name: string } | null;
  /** Our cities with that name, likeliest first (names repeat across states). */
  cities: { id: number; name: string; state: string | null; localities: number }[];
  /** Localities we already have in that city that look alike. */
  similar: string[];
};
export type LocalityRequestReview = {
  decision: "APPROVE" | "REJECT";
  name?: string;
  cityId?: number;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
};

export type AdminProjectClaim = {
  id: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  contactName: string;
  designation: string | null;
  phone: string;
  email: string;
  message: string | null;
  reviewNotes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  hasProof: boolean;
  claimable: boolean;
  user: { id: number; name: string | null; email: string | null; mobileNumber: string | null; createdAt: string };
  project: {
    id: number;
    slug: string;
    name: string;
    developerName: string;
    reraId: string | null;
    cityName: string;
    locality: string;
    stateName: string | null;
    salesPhone: string;
    salesEmail: string | null;
    ownerId: number | null;
    owner: { id: number; name: string | null; email: string | null; lastLogin: string | null } | null;
  };
  related: { id: number; slug: string; name: string; cityName: string; locality: string; reraId: string | null }[];
};

export type AdminProjectContactRow = {
  id: number;
  slug: string | null;
  name: string;
  developerName: string | null;
  cityName: string;
  locality: string;
  stateName: string | null;
  reraId: string | null;
  source: string | null;
  salesPhone: string | null;
  salesPhones: string[];
  salesEmail: string | null;
};

export type AdminProjectContactList = {
  items: AdminProjectContactRow[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  stats: { totalProjects: number; missingAny: number; missingPhone: number; missingEmail: number; missingBoth: number };
  cities: { city: string; count: number }[];
};

export interface AdminCodeChallenge {
  mfaRequired: true;
  challengeId: string;
  /** Masked staff email the code went to. */
  email: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
  devCode?: string;
}

export const adminApi = {
  async listProjectContacts(qs: string) {
    return unwrap(await apiClient.get<AdminProjectContactList>(API_ENDPOINTS.admin.projectContacts.list(qs)));
  },
  async saveProjectContact(id: number, body: { salesPhones: string[]; salesEmail: string }) {
    return unwrap(await apiClient.put<AdminProjectContactRow>(API_ENDPOINTS.admin.projectContacts.save(id), body));
  },
  /** WhatsApp the project's sales number a "claim your project" link. */
  async sendProjectClaimInvite(id: number) {
    return apiClient.post<{ success: boolean; message: string }>(API_ENDPOINTS.admin.projectClaimInvite(id), {});
  },
  async listLocalityRequests(params: { status: string; q?: string; page?: number }) {
    const query = new URLSearchParams({ status: params.status, page: String(params.page ?? 1), ...(params.q ? { q: params.q } : {}) });
    return unwrap(
      await apiClient.get<{ items: AdminLocalityRequest[]; total: number; page: number; pageSize: number; counts: Record<string, number> }>(
        `${API_ENDPOINTS.admin.localityRequests.list}?${query}`,
      ),
    );
  },
  async reviewLocalityRequest(id: number, body: LocalityRequestReview) {
    return unwrap(await apiClient.post<{ id: number; status: string; localityId?: number; existed?: boolean }>(API_ENDPOINTS.admin.localityRequests.review(id), body));
  },
  async listProjectClaims(status: string) {
    return unwrap(await apiClient.get<{ items: AdminProjectClaim[]; counts: Record<string, number> }>(API_ENDPOINTS.admin.projectClaims.list(status)));
  },
  async projectClaimProofUrl(id: number) {
    return unwrap(await apiClient.get<{ url: string }>(API_ENDPOINTS.admin.projectClaims.proofUrl(id)));
  },
  async reviewProjectClaim(id: number, decision: "APPROVE" | "REJECT", notes?: string, alsoProjectIds?: number[]) {
    return unwrap(await apiClient.post<{ id: number; status: string; projectIds?: number[] }>(API_ENDPOINTS.admin.projectClaims.review(id), { decision, notes: notes || null, alsoProjectIds }));
  },
  /** Find or create the owner and get a listing-only token that acts as them. */
  async startAssistedSession(body: { name: string; mobile: string; email: string }) {
    return unwrap(await apiClient.post<AssistedSessionResponse>(`${API_ENDPOINTS.admin.base}/assisted/session`, body));
  },
  /** Email the owner that a listing was created for them. */
  async notifyAssistedOwner(body: { ownerId: number; listingType: "PROPERTY" | "STAY" | "FLATMATE" | "INTERIOR" | "ADVISOR"; title: string; url: string }) {
    return unwrap(await apiClient.post<{ sent: boolean; message?: string }>(`${API_ENDPOINTS.admin.base}/assisted/notify`, body));
  },

  /** Step 1: password. Emails a sign-in code; no session yet. */
  async login(loginId: string, password: string) {
    return unwrap(await apiClient.post<AdminCodeChallenge>(API_ENDPOINTS.admin.auth.login, { loginId, password }));
  },
  /** Step 2: the emailed code. Returns the admin session. */
  async verifyCode(challengeId: string, code: string) {
    return unwrap(await apiClient.post<{ token?: string; accessToken?: string; staff?: StaffUser }>(API_ENDPOINTS.admin.auth.verifyCode, { challengeId, code }));
  },
  async resendCode(challengeId: string) {
    return unwrap(await apiClient.post<Omit<AdminCodeChallenge, "challengeId" | "mfaRequired">>(API_ENDPOINTS.admin.auth.resendCode, { challengeId }));
  },
  async me() {
    return unwrap(await apiClient.get<StaffUser>(API_ENDPOINTS.admin.auth.me));
  },
  async dashboard() {
    return unwrap(await apiClient.get<AdminDashboard>(API_ENDPOINTS.admin.dashboard));
  },
  async badgeCounts() {
    return unwrap(await apiClient.get<AdminBadgeCounts>(API_ENDPOINTS.admin.badgeCounts));
  },
  async overview() {
    return unwrap(await apiClient.get(API_ENDPOINTS.admin.overview));
  },
  async getAnalyticsKpis() {
    return unwrap(await apiClient.get(API_ENDPOINTS.admin.analytics.kpis));
  },
  async listStaff() {
    return unwrap(await apiClient.get<StaffUser[]>(API_ENDPOINTS.admin.staff.list));
  },
  async inviteStaff(body: { email: string; name: string; roles: StaffRole[] }) {
    return unwrap(
      await apiClient.post<StaffUser>(API_ENDPOINTS.admin.staff.invite, {
        email: body.email,
        name: body.name,
        roleName: body.roles[0],
      }),
    );
  },
  async updateStaffRoles(staffId: number, roles: StaffRole[]) {
    return unwrap(await apiClient.patch<StaffUser>(API_ENDPOINTS.admin.staff.update(staffId), { roleName: roles[0] }));
  },
  async deactivateStaff(staffId: number) {
    return unwrap(await apiClient.post<StaffUser>(API_ENDPOINTS.admin.staff.deactivate(staffId)));
  },
  async listConstructionQueue(queue: string) {
    return unwrap(await apiClient.get<{ items: AdminConstructionItem[]; counts: Record<string, number> }>(API_ENDPOINTS.admin.construction.queue(queue)));
  },
  async reviewConstruction(id: number, decision: "APPROVE" | "REQUEST_CHANGES" | "REJECT", notes?: string) {
    return unwrap(await apiClient.post<{ outcome: string }>(API_ENDPOINTS.admin.construction.review(id), { decision, notes: notes || null }));
  },
  async listArchitectQueue(queue: string) {
    return unwrap(await apiClient.get<{ items: AdminArchitectItem[]; counts: Record<string, number> }>(API_ENDPOINTS.admin.architects.queue(queue)));
  },
  async reviewArchitect(id: number, decision: "APPROVE" | "REQUEST_CHANGES" | "REJECT", notes?: string, coaVerified?: boolean) {
    return unwrap(await apiClient.post<{ outcome: string }>(API_ENDPOINTS.admin.architects.review(id), { decision, notes: notes || null, ...(coaVerified !== undefined ? { coaVerified } : {}) }));
  },
  async listSignups(params: { days: number; type: string; stage?: string; q?: string; page?: number }) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
    return unwrap(await apiClient.get<AdminSignupsResponse>(API_ENDPOINTS.admin.signups(qs)));
  },
  async listingFunnel(params: ListingFunnelParams) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
    return unwrap(await apiClient.get<ListingFunnelResponse>(`${API_ENDPOINTS.analytics.listingFunnel}?${qs}`));
  },
  async ownerLeads(params: OwnerLeadsParams & { page?: number; export?: 1 }) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
    return unwrap(await apiClient.get<OwnerLeadsResponse>(API_ENDPOINTS.admin.ownerLeads(qs)));
  },
  async ownerLeadsDetail(userId: number, params: Pick<OwnerLeadsParams, "days" | "from" | "to">) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
    return unwrap(await apiClient.get<OwnerLeadsDetail>(API_ENDPOINTS.admin.ownerLeadsDetail(userId, qs)));
  },
  async listPendingSignups(params: { days: number; status?: string; q?: string; page?: number }) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
    return unwrap(await apiClient.get<AdminPendingSignupsResponse>(API_ENDPOINTS.admin.pendingSignups(qs)));
  },
  async listPanditQueue(queue: string) {
    return unwrap(await apiClient.get<{ items: AdminPanditItem[]; counts: Record<string, number> }>(API_ENDPOINTS.admin.pandits.queue(queue)));
  },
  async reviewPandit(id: number, decision: "APPROVE" | "REQUEST_CHANGES" | "REJECT", notes?: string) {
    return unwrap(await apiClient.post<{ outcome: string }>(API_ENDPOINTS.admin.pandits.review(id), { decision, notes: notes || null }));
  },
  async listPanditReviews(id: number) {
    return unwrap(await apiClient.get<import("@/features/pandit/types").PanditReview[]>(API_ENDPOINTS.admin.pandits.reviews(id)));
  },
  async setPanditReviewHidden(reviewId: number, hidden: boolean) {
    return unwrap(await apiClient.post<unknown>(API_ENDPOINTS.admin.pandits.reviewVisibility(reviewId), { hidden }));
  },
  async listInteriorQueue(queue: string) {
    return unwrap(await apiClient.get<{ items: AdminInteriorItem[]; counts: Record<string, number> }>(API_ENDPOINTS.admin.interiors.queue(queue)));
  },
  async reviewInterior(id: number, decision: "APPROVE" | "REQUEST_CHANGES" | "REJECT", notes?: string) {
    return unwrap(await apiClient.post(API_ENDPOINTS.admin.interiors.review(id), { decision, notes: notes || null }));
  },
  async interiorDocumentUrl(id: number) {
    return unwrap(await apiClient.get<{ url: string }>(API_ENDPOINTS.admin.interiors.documentUrl(id)));
  },
  async reviewInteriorDocument(id: number, status: "VERIFIED" | "REJECTED" | "PENDING", rejectionReason?: string) {
    return unwrap(await apiClient.patch(API_ENDPOINTS.admin.interiors.document(id), { status, rejectionReason: rejectionReason || null }));
  },
  async listPropertyQueue() {
    return unwrap(await apiClient.get<PropertyQcItem[]>(API_ENDPOINTS.admin.properties.queue));
  },
  async reviewProperty(propertyId: number, status: PropertyQcStatus, notes?: string) {
    const backendStatus = status === "SUSPENDED" ? "REJECTED" : status === "SUBMITTED" ? "UNDER_REVIEW" : status;
    return unwrap(await apiClient.post(API_ENDPOINTS.admin.properties.review(propertyId), { status: backendStatus, notes }));
  },
  async suspendProperty(propertyId: number, reason: string) {
    return unwrap(await apiClient.post(API_ENDPOINTS.admin.properties.suspend(propertyId), { reason }));
  },
  async listDocumentQueue(filters?: { status?: string; type?: string; propertyId?: number }) {
    return unwrap(await apiClient.get<AdminDocumentQcItem[]>(API_ENDPOINTS.admin.documents.queue, { params: filters }));
  },
  async reviewDocument(id: number, body: { action: "APPROVE" | "REJECT"; reason?: string; grantPropertyBadge?: boolean }) {
    return unwrap(
      await apiClient.post<{ success: boolean; data?: any; propertyBadgeGranted?: boolean; propertyId?: number }>(
        API_ENDPOINTS.admin.documents.review(id),
        body
      )
    ) as { success: boolean; propertyBadgeGranted?: boolean; propertyId?: number };
  },
  async getDocumentDownloadUrl(id: number) {
    return unwrap(await apiClient.get<{ downloadUrl: string; title: string; mimeType: string }>(API_ENDPOINTS.admin.documents.download(id)));
  },
  async listOrganizations() {
    return unwrap(await apiClient.get<OrgVerificationItem[]>(API_ENDPOINTS.admin.organizations.queue));
  },
  async reviewOrganization(orgId: number, status: OrgVerificationStatus, notes?: string) {
    const backendStatus = status === "UNVERIFIED" ? "PENDING_REVIEW" : status;
    return unwrap(await apiClient.post(API_ENDPOINTS.admin.organizations.verify(orgId), { status: backendStatus, notes }));
  },
  async updateOrganizationAllowance(orgId: number, updates: { seatsLimit?: number; contactCredits?: number }) {
    return unwrap(await apiClient.patch(API_ENDPOINTS.admin.organizations.updateAllowance(orgId), updates));
  },
  /** Server-side search (id, mobile, email or name), newest first. */
  async listUsers(params: UserListParams = {}) {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set("q", params.q.trim());
    if (params.status) qs.set("status", params.status);
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("pageSize", String(params.pageSize));
    const url = `${API_ENDPOINTS.admin.users.list}${qs.size ? `?${qs}` : ""}`;
    return unwrap(await apiClient.get<UserListPage>(url));
  },
  async updateUserStatus(userId: number, status: "ACTIVE" | "SUSPENDED" | "BLOCKED", reason?: string) {
    return unwrap(await apiClient.patch(API_ENDPOINTS.admin.users.status(userId), { status, reason }));
  },
  async listBillingOrders() {
    return unwrap(await apiClient.get<AdminBillingOrder[]>(API_ENDPOINTS.admin.billing.orders));
  },
  async listRefunds() {
    return unwrap(await apiClient.get<AdminRefundCase[]>(API_ENDPOINTS.admin.billing.refunds));
  },
  async requestRefund(body: { orderNumber: string; targetName: string; amount: number; reason: string }) {
    return unwrap(await apiClient.post<AdminRefundCase>(API_ENDPOINTS.admin.billing.refunds, body));
  },
  async decideRefund(caseId: string | number, decision: "APPROVED" | "REJECTED") {
    return unwrap(await apiClient.post<AdminRefundCase>(API_ENDPOINTS.admin.billing.decideRefund(caseId), { decision }));
  },
  async listDisputes() {
    return unwrap(await apiClient.get<AdminDisputeCase[]>(API_ENDPOINTS.admin.disputes.list));
  },
  async updateDisputeStatus(id: string, status: DisputeStatus, notes?: string) {
    return unwrap(await apiClient.patch<AdminDisputeCase>(API_ENDPOINTS.admin.disputes.updateStatus(id), { status, notes }));
  },
  async assignDispute(id: string, staffName: string) {
    return unwrap(await apiClient.post<AdminDisputeCase>(API_ENDPOINTS.admin.disputes.assign(id), { staffName }));
  },
  async listFraudAlerts() {
    return unwrap(await apiClient.get<AdminFraudAlert[]>(API_ENDPOINTS.admin.fraud.alerts));
  },
  async resolveFraudAlert(id: string, status: "RESOLVED" | "DISMISSED", notes?: string) {
    return unwrap(await apiClient.post<AdminFraudAlert>(API_ENDPOINTS.admin.fraud.resolve(id), { status, notes }));
  },
  async listContactUnlocks() {
    return unwrap(await apiClient.get<AdminContactUnlockTrace[]>(API_ENDPOINTS.admin.unlocks.list));
  },
  async autoDistributeWorkload(scope: "PROPERTY" | "ORGANIZATION") {
    return unwrap(await apiClient.post<{ success: boolean; message: string; count?: number }>(API_ENDPOINTS.admin.workload.autoDistribute, { scope }));
  },
  async assignTicket(targetType: "PROPERTY" | "ORGANIZATION" | "DISPUTE", targetId: string | number, staffId: number) {
    return unwrap(await apiClient.post<{ success: boolean; assignedTo?: string }>(API_ENDPOINTS.admin.workload.assign, { targetType, targetId, staffId }));
  },
  async listAuditLogs() {
    return unwrap(await apiClient.get<AdminAuditLog[]>(API_ENDPOINTS.admin.audit.logs));
  },
  async getGovernance() {
    return unwrap(await apiClient.get<AdminGovernanceSettings>(API_ENDPOINTS.admin.governance));
  },
  async updateGovernance(settings: Partial<AdminGovernanceSettings>, reason: string) {
    return unwrap(await apiClient.patch<AdminGovernanceSettings>(API_ENDPOINTS.admin.governance, { ...settings, reason }));
  },
};

// ---------------------------------------------------------------------------
// Lead Finder (sales sourcing)
// ---------------------------------------------------------------------------
export const LEAD_TYPES = ["PG", "STAY", "RENTAL", "PROJECT", "BUILDER", "AGENT", "INTERIOR"] as const;
export type LeadType = (typeof LEAD_TYPES)[number];
export const LEAD_STATUSES = ["NEW", "NO_ANSWER", "CALL_BACK", "INTERESTED", "DOCS_PENDING", "LISTED", "NOT_INTERESTED", "DO_NOT_CONTACT"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export interface LeadSearchResult {
  placeId: string;
  name: string;
  address: string;
  businessStatus: string | null;
  mapsUrl: string | null;
  lat: number | null;
  lng: number | null;
  lead: { id: number; placeId: string; status: LeadStatus } | null;
}
export interface LeadSearchResponse {
  query: string;
  cached: boolean;
  nextPageToken: string | null;
  /** Businesses skipped because they're already saved as leads (when hideSaved is on). */
  hiddenSaved: number;
  results: LeadSearchResult[];
}
export interface LeadActivity {
  id: number;
  staffName: string;
  action: string;
  status: LeadStatus | null;
  note: string | null;
  createdAt: string;
}
export interface SourcingLead {
  id: number;
  placeId: string;
  type: LeadType;
  status: LeadStatus;
  cityName: string;
  locality: string | null;
  countryCode: string;
  assignedToId: number | null;
  assignedToName: string | null;
  createdByName: string;
  nextFollowUpAt: string | null;
  ownerName: string | null;
  ownerMobile: string | null;
  ownerEmail: string | null;
  notes: string | null;
  intake: Record<string, string | boolean> | null;
  listedType: string | null;
  listedUrl: string | null;
  lastContactAt: string | null;
  createdAt: string;
  updatedAt: string;
  place?: { name: string; address: string } | null;
  activities?: LeadActivity[];
}
export interface LeadPlaceDetails {
  placeId: string;
  name: string;
  address: string;
  businessStatus: string | null;
  mapsUrl: string | null;
  phone: string | null;
  phoneInternational: string | null;
  website: string | null;
  rating: number | null;
  ratingCount: number | null;
  hours: string[];
}
export interface LeadStats {
  byStatus: Partial<Record<LeadStatus, number>>;
  callsToday: number;
  listedThisWeek: number;
  dueToday: number;
  usage: { searches: { used: number; cap: number }; lookups: { used: number; cap: number } };
  listedByStaff: Array<{ name: string; count: number }>;
}

const LF = `${API_ENDPOINTS.admin.base}/lead-finder`;
export const leadFinderApi = {
  async search(params: { type: LeadType; city: string; locality?: string; keyword?: string; country?: string; pageToken?: string; hideSaved?: "0" | "1" }) {
    return unwrap(await apiClient.get<LeadSearchResponse>(`${LF}/search`, { params }));
  },
  async saveLeads(leads: Array<{ placeId: string; type: LeadType; cityName: string; locality?: string | null; countryCode?: string; name?: string | null; address?: string | null }>) {
    return unwrap(await apiClient.post<{ created: number; skipped: number }>(`${LF}/leads`, { leads }));
  },
  async list(params: { status?: LeadStatus; type?: LeadType; city?: string; locality?: string; assigned?: string; due?: "today"; page?: number }) {
    return unwrap(
      await apiClient.get<{ total: number; page: number; pageSize: number; counts: Partial<Record<LeadStatus, number>>; items: SourcingLead[] }>(`${LF}/leads`, { params }),
    );
  },
  async get(id: number, refresh = false) {
    return unwrap(
      await apiClient.get<{ lead: SourcingLead; place: LeadPlaceDetails | null; placeError?: string }>(`${LF}/leads/${id}`, { params: refresh ? { refresh: 1 } : undefined }),
    );
  },
  async update(
    id: number,
    body: Partial<{ status: LeadStatus; assignedToId: number | null; nextFollowUpAt: string | null; ownerName: string | null; ownerMobile: string | null; ownerEmail: string | null; notes: string | null; intake: Record<string, string | boolean> | null; note: string }>,
  ) {
    return unwrap(await apiClient.patch<SourcingLead>(`${LF}/leads/${id}`, body));
  },
  async logActivity(id: number, body: { action: "CALL" | "WHATSAPP" | "NOTE"; status?: LeadStatus; note?: string; nextFollowUpAt?: string | null }) {
    return unwrap(await apiClient.post<SourcingLead>(`${LF}/leads/${id}/activity`, body));
  },
  async markListed(id: number, body: { listedType: "PROPERTY" | "STAY" | "FLATMATE" | "INTERIOR" | "ADVISOR"; listedUrl: string; listedOwnerId?: number }) {
    return unwrap(await apiClient.post<SourcingLead>(`${LF}/leads/${id}/listed`, body));
  },
  async stats() {
    return unwrap(await apiClient.get<LeadStats>(`${LF}/stats`));
  },
};

export type SignupStage = "PUBLISHED" | "IN_PROGRESS" | "ENGAGED" | "SIGNED_UP_ONLY";
export type AdminSignup = {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  createdAt: string;
  lastLogin: string | null;
  credits: number;
  signupSource: string;
  source: string;
  utm: { source: string | null; medium: string | null; campaign: string | null } | null;
  referrer: string | null;
  landingPage: string | null;
  signupPage: string | null;
  intent: string | null;
  device: string | null;
  listings: { properties: number; propertiesLive: number; business: number; businessLive: number; projects: number; flatmate: number };
  listingItems?: { kind: "PROPERTY" | "INTERIOR" | "CONSTRUCTION" | "PANDIT" | "ARCHITECT" | "STAY" | "PROJECT" | "FLATMATE"; id: number; status: string | null; slug?: string | null; city?: string | null; countryCode?: string | null }[];
  activity: { unlocks: number; visits: number };
  stage: SignupStage;
};
/** Someone who requested a signup OTP; completedAt is null when they never finished. */
export type AdminPendingSignup = {
  id: number;
  email: string;
  name: string;
  mobileNumber: string;
  otpRequestCount: number;
  lastUniqueId: string | null;
  lastSendError: string | null;
  contactedAt?: string | null;
  contactedBy?: string | null;
  followUpNote?: string | null;
  lastRequestedAt: string;
  completedAt: string | null;
  userId: number | null;
  createdAt: string;
  emailsTriedWithMobile: number;
  accountIdForMobile: number | null;
};
export type AdminPendingSignupsResponse = { matched: number; page: number; pageSize: number; items: AdminPendingSignup[] };

export type AdminSignupsResponse = {
  days: number;
  type: string;
  summary: { total: number; byStage: Record<string, number>; bySource: Record<string, number> };
  items: AdminSignup[];
  page: number;
  pageSize: number;
  hasMore: boolean;
};

// ----------------- Owner leads (are listers getting contacted?) -----------------
export type OwnerLeadKind = "PROPERTY" | "PROJECT" | "STAY" | "FLATMATE" | "ADVISOR" | "ARCHITECT" | "CONSTRUCTION" | "PANDIT" | "INTERIOR";
export type OwnerLeadsParams = { days?: number; from?: string; to?: string; kind?: string; city?: string; q?: string; show?: "all" | "zero" | "with" };
export type OwnerLeadRow = {
  userId: number;
  name: string | null;
  phone: string | null;
  email: string | null;
  joinedAt: string;
  liveListings: number;
  kinds: OwnerLeadKind[];
  city: string | null;
  leads: number;
  unlocks: number;
  calls: number;
  whatsapp: number;
  enquiries: number;
  visits: number;
  lastLeadAt: string | null;
  lastLeadEver: string | null;
};
export type OwnerLeadsSummary = {
  listers: number;
  listersWithLeads: number;
  liveListings: number;
  leads: number;
  buyers: number;
  byType: Partial<Record<"UNLOCK" | "CALL_CLICK" | "WHATSAPP_CLICK" | "ENQUIRY" | "VISIT", number>>;
  byKind: { kind: OwnerLeadKind; listers: number; live: number; listersWithLeads: number; leads: number }[];
  daily: { day: string; leads: number; listers: number }[];
};
export type OwnerLeadsResponse = {
  window: { from: string; to: string };
  summary: OwnerLeadsSummary | null;
  rows: OwnerLeadRow[];
  matched: number;
  page: number;
  pageSize: number;
  tracking: { since: string | null };
};
export type OwnerLeadsDetail = {
  owner: { id: number; name: string | null; mobileNumber: string | null; email: string | null; createdAt: string; credits: number };
  listings: { kind: OwnerLeadKind; listingId: number; title: string | null; city: string | null; leads: number; lastLeadEver: string | null }[];
  events: {
    id: number;
    type: "UNLOCK" | "CALL_CLICK" | "WHATSAPP_CLICK" | "ENQUIRY" | "VISIT";
    listingKind: OwnerLeadKind;
    listingId: number;
    listingTitle: string | null;
    city: string | null;
    platform: string | null;
    createdAt: string;
    actorUserId: number | null;
    buyerName: string | null;
    buyerPhone: string | null;
  }[];
};

// ---- Listing-form funnel (/admin/listing-funnel) ----
export type ListingFunnelParams = { days?: number; from?: string; to?: string; form?: string; device?: string; source?: string };
type FunnelBucket = { key: string; sessions: number; published: number };
export type ListingFunnelResponse = {
  window: { from: string; to: string };
  /** `automated`: visits by scrapers, left out of every other number. */
  totals: { sessions: number; published: number; loginWall: number; automated?: number };
  funnel: Array<{ stepIndex: number; step: string; sessions: number; pct: number }>;
  leftAt: Array<{ form: string; step: string | null; stepIndex: number | null; sessions: number }>;
  blockers: Array<{ form: string; step: string | null; reason: string; event: string; times: number; sessions: number }>;
  timing: Array<{ form: string; step: string | null; stepIndex: number | null; medianSeconds: number | null; completions: number }>;
  byForm: FunnelBucket[];
  byDevice: FunnelBucket[];
  bySource: FunnelBucket[];
  daily: Array<{ day: string; sessions: number; published: number }>;
  /** People per step inside the signup popup of a listing form; name…password = had something in that box. */
  signup?: Record<"shown" | "typed" | "pressed" | "account" | "code" | "verified" | "signup" | "name" | "mobile" | "email" | "password", number> & {
    errors: Array<{ screen: string; message: string; times: number; sessions: number }>;
    /** Last thing done in the popup by people who didn't publish. */
    stops: Array<{ screen: string; action: string; sessions: number; medianSeconds: number | null }>;
  };
  /** Logged-out posters who gave a mobile / email but didn't publish (newest first). */
  contacts?: Array<{ sessionId: string; form: string; device: string | null; source: string | null; name: string | null; mobile: string | null; email: string | null; lastStep: string | null; path: string | null; givenAt: string; lastAt: string | null }>;
};
