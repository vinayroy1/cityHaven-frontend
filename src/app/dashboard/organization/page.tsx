"use client";

import { formatMoney } from "@/lib/money";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Crown,
  Loader2,
  Check,
  Copy,
  CreditCard,
  History,
  LockKeyhole,
  MailCheck,
  MailPlus,
  Plus,
  RefreshCw,
  Settings2,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { APP_CONFIG } from "@/constants/app-config";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { BackButton } from "@/components/common/BackButton";
import { OrgSettingsPanel } from "./OrgSettingsPanel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OrgVerificationPanel } from "./OrgVerificationPanel";
import {
  Organization,
  OrganizationMember,
  OrganizationRole,
  useCreateOrganizationMutation,
  useInviteOrganizationMemberMutation,
  useMyOrganizationsQuery,
  useOrganizationActivityQuery,
  useOrganizationInvitationsQuery,
  useOrganizationMembersQuery,
  useOrganizationPropertiesQuery,
  useResendOrganizationInvitationMutation,
  useRevokeOrganizationInvitationMutation,
  useRemoveOrganizationMemberMutation,
  useTransferOrganizationOwnerMutation,
  useUpdateOrganizationMemberMutation,
} from "@/features/organizations/api";
import {
  useGetBillingSummaryQuery,
  useGetOrgCreditTransactionsQuery,
} from "@/features/contactVerify/api";
import { DISPLAY_LOCALE } from "@/lib/locale";

const roleOptions: Array<{ value: OrganizationRole; label: string; description: string }> = [
  { value: "OWNER", label: "Owner", description: "Billing, team, listings, and org settings" },
  { value: "ADMIN", label: "Admin", description: "Manage team, listings, and leads" },
  { value: "MANAGER", label: "Manager", description: "Assign work and review team inventory" },
  { value: "AGENT", label: "Agent", description: "Create listings and handle assigned leads" },
  { value: "VIEWER", label: "Viewer", description: "Read-only access for reports and audits" },
];

const assignableRoleOptions = roleOptions.filter((role) => role.value !== "OWNER") as Array<{
  value: Exclude<OrganizationRole, "OWNER">;
  label: string;
  description: string;
}>;

const roleTone: Record<string, string> = {
  OWNER: "border-amber-200 bg-amber-50 text-amber-800",
  ADMIN: "border-rose-200 bg-rose-50 text-rose-700",
  MANAGER: "border-sky-200 bg-sky-50 text-sky-700",
  AGENT: "border-emerald-200 bg-emerald-50 text-emerald-700",
  VIEWER: "border-slate-200 bg-slate-50 text-slate-700",
};

function getErrorMessage(error: unknown) {
  const err = error as {
    data?: {
      message?: string;
      errors?: Array<{ message?: string; path?: string }>;
    };
    message?: string;
    status?: string | number;
  };
  if (err?.data?.errors && Array.isArray(err.data.errors) && err.data.errors.length > 0) {
    const errorDetails = err.data.errors.map((e) => e.message).filter(Boolean).join(". ");
    if (errorDetails) return errorDetails;
  }
  return err?.data?.message || err?.message || (err?.status ? `Request failed (${err.status})` : "Something went wrong");
}

function memberName(member: OrganizationMember) {
  return member.user?.name || member.user?.mobileNumber || member.user?.email || `User #${member.userId}`;
}

function roleLabel(role?: string | null) {
  if (!role) return "Member";
  return role[0] + role.slice(1).toLowerCase();
}

type OrgTab = "team" | "listings" | "credits" | "verification" | "settings";
const TABS: { id: OrgTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "team", label: "Team", icon: Users },
  { id: "listings", label: "Listings", icon: Building2 },
  { id: "credits", label: "Credits", icon: CreditCard },
  { id: "verification", label: "Verification", icon: ShieldCheck },
  { id: "settings", label: "Settings", icon: Settings2 },
];
const ORG_TYPE_LABEL: Record<string, string> = { AGENCY: "Agency", BUILDER: "Builder", COMPANY: "Company", OWNER_COMPANY: "Owner company" };

function OrganizationDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null);
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState("AGENCY");
  const [orgAddress, setOrgAddress] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [memberRole, setMemberRole] = useState<Exclude<OrganizationRole, "OWNER">>("AGENT");
  const [lastInviteLink, setLastInviteLink] = useState("");
  const [inviteSuccessMsg, setInviteSuccessMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [resendSuccessId, setResendSuccessId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<OrganizationMember | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<OrgTab>(TABS.some((t) => t.id === initialTab) ? (initialTab as OrgTab) : "team");

  useEffect(() => {
    const token = localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
    if (!token) {
      window.setTimeout(() => setHasToken(false), 0);
      router.replace("/login?redirect=/dashboard/organization");
      return;
    }
    window.setTimeout(() => setHasToken(true), 0);
  }, [router]);

  const {
    data: organizations = [],
    isLoading: isOrgLoading,
    isFetching: isOrgFetching,
    error: orgError,
    refetch: refetchOrgs,
  } = useMyOrganizationsQuery(undefined, { skip: hasToken !== true });

  const selectedOrg = useMemo(
    () => organizations.find((org) => org.id === selectedOrgId) || organizations[0],
    [organizations, selectedOrgId],
  );

  const myRole = selectedOrg?.role?.name;
  const canManageTeam = myRole === "OWNER" || myRole === "ADMIN";
  const canTransferOwner = myRole === "OWNER";
  const shouldEmphasizeCreate = searchParams.get("create") === "1";

  const {
    data: members = [],
    isLoading: isMembersLoading,
    isFetching: isMembersFetching,
    error: membersError,
    refetch: refetchMembers,
  } = useOrganizationMembersQuery(selectedOrg?.id ?? 0, { skip: !selectedOrg?.id });

  const {
    data: invitations = [],
    isFetching: isInvitationsFetching,
    refetch: refetchInvitations,
  } = useOrganizationInvitationsQuery(selectedOrg?.id ?? 0, { skip: !selectedOrg?.id || !canManageTeam });

  const { data: activity = [], refetch: refetchActivity } = useOrganizationActivityQuery(selectedOrg?.id ?? 0, {
    skip: !selectedOrg?.id || !canManageTeam,
  });

  const {
    data: orgProperties = [],
    isFetching: isPropertiesFetching,
    refetch: refetchProperties,
  } = useOrganizationPropertiesQuery(selectedOrg?.id ?? 0, { skip: !selectedOrg?.id });

  // Billing summary & Credit transactions ledger
  const { data: billingSummaryData, refetch: refetchBilling } = useGetBillingSummaryQuery(
    { target: "ORG", organizationId: selectedOrg?.id },
    { skip: !selectedOrg?.id }
  );
  const billingSummary = billingSummaryData?.data;

  const { data: creditLedgerData, refetch: refetchLedger } = useGetOrgCreditTransactionsQuery(
    { organizationId: selectedOrg?.id ?? 0 },
    { skip: !selectedOrg?.id }
  );
  const creditLedger = creditLedgerData?.data?.items ?? [];

  const [createOrganization, { isLoading: isCreatingOrg }] = useCreateOrganizationMutation();
  const [inviteMember, { isLoading: isInvitingMember }] = useInviteOrganizationMemberMutation();
  const [revokeInvitation, { isLoading: isRevokingInvitation }] = useRevokeOrganizationInvitationMutation();
  const [resendInvitation] = useResendOrganizationInvitationMutation();
  const [transferOwner, { isLoading: isTransferringOwner }] = useTransferOrganizationOwnerMutation();
  const [updateMember, { isLoading: isUpdatingMember }] = useUpdateOrganizationMemberMutation();
  const [removeMember, { isLoading: isRemovingMember }] = useRemoveOrganizationMemberMutation();

  const memberStats = useMemo(() => {
    return members.reduce<Record<string, number>>((acc, member) => {
      const role = member.role?.name || "MEMBER";
      acc[role] = (acc[role] || 0) + 1;
      return acc;
    }, {});
  }, [members]);

  const pendingInvitesCount = canManageTeam ? invitations.filter((invite) => invite.status === "PENDING").length : 0;
  const seatsUsed = members.length + pendingInvitesCount;
  const setupSteps = [
    { label: "Verify your organization", hint: "Add GSTIN or RERA", done: selectedOrg?.verificationStatus === "VERIFIED", action: () => setTab("verification") },
    { label: "Invite your team", hint: "Agents, managers or admins", done: seatsUsed > 1, action: () => setTab("team") },
    { label: "Post your first listing", hint: "Under your company name", done: orgProperties.length > 0, action: () => setTab("listings") },
  ];
  const orgCredits = billingSummary?.credits ?? 0;
  const freeSeats = billingSummary?.allowances?.seats?.freeLimit ?? 2;
  const costPerExtraMember = billingSummary?.allowances?.seats?.costPerAdditionalMember ?? 10;
  const isBeyondFree = seatsUsed >= freeSeats;
  const canInviteMore = !isBeyondFree || orgCredits >= costPerExtraMember;
  const billableMembersCount = Math.max(0, seatsUsed - freeSeats);

  const createOrg = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    try {
      const org = await createOrganization({
        name: orgName.trim(),
        type: orgType,
        address: orgAddress.trim() || undefined,
        countryCode: "IN",
      }).unwrap();
      setOrgName("");
      setOrgAddress("");
      setSelectedOrgId(org.id);
      toast.success("Organization workspace created successfully!");
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const inviteUserToOrg = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedOrg?.id) return;
    setActionError(null);
    setInviteSuccessMsg(null);
    setLastInviteLink("");
    setCopiedLink(false);
    const targetEmail = inviteEmail.trim().toLowerCase();
    try {
      const invitation = await inviteMember({
        orgId: selectedOrg.id,
        email: targetEmail,
        role: memberRole,
      }).unwrap();
      setInviteEmail("");
      setMemberRole("AGENT");
      if (invitation.token && typeof window !== "undefined") {
        setLastInviteLink(`${window.location.origin}/dashboard/organization/invitations/${invitation.token}`);
      }
      if (invitation.emailSent) {
        setInviteSuccessMsg(`Invitation email sent directly to ${targetEmail} with joining link!`);
        toast.success(`Invitation email sent to ${targetEmail}`);
      } else {
        setInviteSuccessMsg(`Invitation created for ${targetEmail}.`);
        toast.success(`Invitation created for ${targetEmail}`);
      }
      void refetchBilling();
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const handleResendInvitation = async (invitationId: number, email?: string | null) => {
    if (!selectedOrg?.id) return;
    setActionError(null);
    setResendingId(invitationId);
    try {
      const res = await resendInvitation({ orgId: selectedOrg.id, invitationId }).unwrap();
      setResendSuccessId(invitationId);
      if (res?.token && typeof window !== "undefined") {
        setLastInviteLink(`${window.location.origin}/dashboard/organization/invitations/${res.token}`);
      }
      setInviteSuccessMsg(`Invitation email resent to ${email || "member"}!`);
      toast.success(`Invitation resent to ${email || "member"}`);
      setTimeout(() => setResendSuccessId(null), 3500);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setResendingId(null);
    }
  };

  const copyInviteLink = async (url: string) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Invitation link copied to clipboard");
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore
    }
  };

  const transferOwnership = async (member: OrganizationMember) => {
    if (!selectedOrg?.id || member.role?.name === "OWNER") return;
    setActionError(null);
    try {
      await transferOwner({ orgId: selectedOrg.id, memberId: member.id }).unwrap();
      toast.success(`Ownership transferred to ${memberName(member)}`);
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const revokePendingInvitation = async (invitationId: number) => {
    if (!selectedOrg?.id) return;
    setActionError(null);
    try {
      await revokeInvitation({ orgId: selectedOrg.id, invitationId }).unwrap();
      toast.success("Invitation revoked");
      void refetchBilling();
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const changeRole = async (member: OrganizationMember, role: OrganizationRole) => {
    if (!selectedOrg?.id || member.role?.name === role) return;
    setActionError(null);
    try {
      await updateMember({ orgId: selectedOrg.id, memberId: member.id, role }).unwrap();
      toast.success(`Role updated to ${roleLabel(role)}`);
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const deleteMember = async (member: OrganizationMember) => {
    if (!selectedOrg?.id) return;
    setActionError(null);
    try {
      await removeMember({ orgId: selectedOrg.id, memberId: member.id }).unwrap();
      setMemberToDelete(null);
      toast.success("Member removed from workspace");
      void refetchBilling();
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const refreshAll = () => {
    refetchOrgs();
    if (selectedOrg?.id) {
      refetchMembers();
      refetchProperties();
      if (canManageTeam) {
        refetchInvitations();
        refetchActivity();
      }
      refetchBilling();
      refetchLedger();
    }
  };

  if (hasToken === false || hasToken === null) {
    return null;
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-150">
      <HeaderNav />
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:gap-5 px-3 sm:px-6 lg:px-8 py-3 sm:py-6">
        <div>
          <BackButton fallbackHref="/dashboard" label="Back to Dashboard" variant="ghost" size="sm" />
        </div>

        <div className="flex items-center justify-between gap-2">
          <BackButton fallbackHref="/dashboard" label="Dashboard" variant="ghost" size="sm" />
          <button
            type="button"
            onClick={refreshAll}
            aria-label="Refresh"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isOrgFetching || isMembersFetching || isPropertiesFetching ? "animate-spin text-rose-600 dark:text-rose-400" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
        {organizations.length === 0 && !isOrgLoading && (
          <div>
            <h1 className="text-xl font-black tracking-tight text-slate-950 sm:text-3xl dark:text-white">Organization workspace</h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-400">Bring your team together: shared credits, team listings and roles.</p>
          </div>
        )}

        {(actionError || orgError || membersError) && (
          <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError || getErrorMessage(orgError || membersError)}</span>
          </div>
        )}

        {isOrgLoading ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-6 w-6 animate-spin text-rose-600" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Loading organization workspace...</p>
          </div>
        ) : organizations.length === 0 ? (
          <div className="mx-auto w-full max-w-2xl py-2 sm:py-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-slate-950 dark:text-white">
                    Create Your Organization Workspace
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Collaborate with your team, share contact unlock credits, and publish listings under your company brand.
                  </p>
                </div>
              </div>

              <form onSubmit={createOrg} className="mt-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Company / Agency Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    value={orgName}
                    onChange={(event) => setOrgName(event.target.value)}
                    required
                    placeholder="e.g. Skyline Real Estate, Apex Builders"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Workspace Type
                    </label>
                    <Select value={orgType} onValueChange={(v) => setOrgType(v)}>
                      <SelectTrigger className="mt-1.5 w-full text-xs sm:text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AGENCY">Agency</SelectItem>
                        <SelectItem value="BUILDER">Builder</SelectItem>
                        <SelectItem value="OWNER_COMPANY">Owner Company</SelectItem>
                        <SelectItem value="COMPANY">Company</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Office Address <span className="text-slate-400 font-normal">(optional)</span>
                    </label>
                    <input
                      value={orgAddress}
                      onChange={(event) => setOrgAddress(event.target.value)}
                      placeholder="e.g. Sector 62, Noida"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCreatingOrg || !orgName.trim()}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60 dark:bg-rose-600 dark:hover:bg-rose-700"
                >
                  {isCreatingOrg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  <span>Create Workspace</span>
                </button>
              </form>

              <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  What you get with an organization
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800/80 dark:bg-slate-850">
                    <Users className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <h3 className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">Team Management</h3>
                    <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">Invite managers and agents with custom permissions.</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800/80 dark:bg-slate-850">
                    <LockKeyhole className="h-4 w-4 text-amber-500" />
                    <h3 className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">Pooled Credits</h3>
                    <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">Share contact unlocks and lead allowances across all staff.</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800/80 dark:bg-slate-850">
                    <Building2 className="h-4 w-4 text-indigo-500" />
                    <h3 className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">Company Listings</h3>
                    <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">Publish properties directly under your official brand.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:gap-4">
            {/* Org header: identity, role, verification, switcher */}
            {selectedOrg && (
              <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-rose-50 text-lg font-black text-rose-600 sm:h-14 sm:w-14 dark:border-slate-700 dark:bg-rose-950/40 dark:text-rose-300">
                      {selectedOrg.logo ? (
                        // eslint-disable-next-line @next/next/no-img-element -- user-uploaded logo
                        <img src={selectedOrg.logo} alt="" className="h-full w-full object-cover" />
                      ) : (
                        selectedOrg.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <h1 className="truncate text-lg font-black tracking-tight text-slate-950 sm:text-2xl dark:text-white">{selectedOrg.name}</h1>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{ORG_TYPE_LABEL[selectedOrg.type || ""] || "Organization"}</span>
                        <span className={`rounded-full border px-2 py-0.5 font-bold ${roleTone[myRole || "VIEWER"] || roleTone.VIEWER}`}>You: {roleLabel(myRole)}</span>
                        <button type="button" onClick={() => setTab("verification")} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${selectedOrg.verificationStatus === "VERIFIED" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
                          {selectedOrg.verificationStatus === "VERIFIED" ? <ShieldCheck className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                          {selectedOrg.verificationStatus === "VERIFIED" ? "Verified" : selectedOrg.verificationStatus === "CHANGES_REQUESTED" ? "Action needed" : "Not verified yet"}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {organizations.length > 1 && (
                      <Select value={String(selectedOrg.id)} onValueChange={(v) => { setSelectedOrgId(Number(v)); setShowCreateForm(false); }}>
                        <SelectTrigger aria-label="Switch workspace" className="min-w-0 flex-1 sm:w-56 sm:flex-none"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {organizations.map((org: Organization) => (
                            <SelectItem key={org.id} value={String(org.id)}>{org.name} · {roleLabel(org.role?.name)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowCreateForm((v) => !v)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" /> {showCreateForm ? "Close" : "New workspace"}
                    </button>
                  </div>
                </div>
                {showCreateForm && (
                  <div className="mt-3 max-w-md">
                  <form onSubmit={createOrg} className="mt-3.5 border-t border-slate-100 pt-3 dark:border-slate-800 space-y-2.5">
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">New workspace</p>
                    <label className="block">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">Company / agency name</span>
                      <input
                        value={orgName}
                        onChange={(event) => setOrgName(event.target.value)}
                        required
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        placeholder="Awasio Realty"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">Type</span>
                      <Select value={orgType} onValueChange={(v) => setOrgType(v)}>
                        <SelectTrigger size="sm" className="mt-1 w-full text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AGENCY">Agency</SelectItem>
                          <SelectItem value="BUILDER">Builder</SelectItem>
                          <SelectItem value="OWNER_COMPANY">Owner company</SelectItem>
                          <SelectItem value="COMPANY">Company</SelectItem>
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">Office address</span>
                      <input
                        value={orgAddress}
                        onChange={(event) => setOrgAddress(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        placeholder="Area, city"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isCreatingOrg || !orgName.trim()}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isCreatingOrg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                      Create workspace
                    </button>
                  </form>
                  </div>
                )}
              </section>
            )}

            {/* Key numbers */}
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar sm:grid sm:grid-cols-2 xl:grid-cols-4 sm:gap-3">
                <div className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-2.5 sm:p-4 shadow-2xs min-w-[95px] sm:min-w-0 shrink-0 sm:shrink dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Users className="h-3.5 w-3.5 text-rose-500" />
                    <span className="truncate">Team</span>
                  </div>
                  <p className="mt-1 sm:mt-2 text-lg sm:text-2xl font-black text-slate-950 dark:text-white">
                    {seatsUsed} <span className="text-xs sm:text-sm font-semibold text-slate-400">active</span>
                  </p>
                  <p className="mt-0.5 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                    {seatsUsed <= freeSeats ? `${freeSeats} Free seats` : `${billableMembersCount} extra seat${billableMembersCount === 1 ? "" : "s"}`}
                  </p>
                </div>

                <div className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-2.5 sm:p-4 shadow-2xs min-w-[95px] sm:min-w-0 shrink-0 sm:shrink dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <LockKeyhole className="h-3.5 w-3.5 text-amber-500" />
                    <span className="truncate">Credits</span>
                  </div>
                  <p className="mt-1 sm:mt-2 text-lg sm:text-2xl font-black text-emerald-700 dark:text-emerald-400">{billingSummary?.credits ?? 0}</p>
                  <p className="mt-0.5 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">Shared owner pool</p>
                </div>

                <Link
                  href={selectedOrg?.id ? `/dashboard/properties?scope=org&orgId=${selectedOrg.id}` : "/dashboard/properties?scope=org"}
                  className="group rounded-xl sm:rounded-lg border border-slate-200 bg-white p-2.5 sm:p-4 shadow-2xs transition hover:border-rose-300 hover:shadow-xs min-w-[95px] sm:min-w-0 shrink-0 sm:shrink dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 group-hover:text-rose-600 dark:text-slate-400">
                      <Building2 className="h-3.5 w-3.5 text-indigo-500" />
                      <span className="truncate">Listings</span>
                    </div>
                    <ChevronRight className="h-3 w-3 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-rose-600 hidden sm:block" />
                  </div>
                  <p className="mt-1 sm:mt-2 text-lg sm:text-2xl font-black text-slate-950 dark:text-white">{orgProperties.length}</p>
                  <p className="mt-0.5 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">View all →</p>
                </Link>

                <div className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-2.5 sm:p-4 shadow-2xs min-w-[95px] sm:min-w-0 shrink-0 sm:shrink dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="truncate">Team Handlers</span>
                  </div>
                  <p className="mt-1 sm:mt-2 text-lg sm:text-2xl font-black text-slate-950 dark:text-white">{(memberStats.AGENT || 0) + (memberStats.MANAGER || 0)}</p>
                  <p className="mt-0.5 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">Agents & Managers</p>
                </div>
              </div>

            {/* Get started checklist (until done) */}
            {selectedOrg && canManageTeam && setupSteps.some((s) => !s.done) && (
              <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5 sm:p-4 dark:border-rose-900/60 dark:bg-rose-950/20">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-black text-slate-950 dark:text-white">Get started</h2>
                  <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">{setupSteps.filter((s) => s.done).length} of {setupSteps.length} done</span>
                </div>
                <ol className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {setupSteps.map((step, i) => (
                    <li key={step.label}>
                      <button
                        type="button"
                        onClick={step.action}
                        disabled={step.done}
                        className={`flex w-full items-center gap-2.5 rounded-xl border bg-white p-2.5 text-left text-xs transition dark:bg-slate-900 ${step.done ? "border-emerald-200 opacity-70 dark:border-emerald-900" : "border-slate-200 hover:border-rose-300 dark:border-slate-700"}`}
                      >
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${step.done ? "bg-emerald-500 text-white" : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"}`}>
                          {step.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                        </span>
                        <span className="min-w-0">
                          <span className={`block font-bold ${step.done ? "text-slate-500 line-through" : "text-slate-900 dark:text-white"}`}>{step.label}</span>
                          <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{step.hint}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Tabs */}
            <div className="sticky top-16 z-20 -mx-3 border-b border-slate-200 bg-slate-50/95 px-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:bg-white sm:px-1.5 dark:border-slate-800 dark:bg-slate-950/95 sm:dark:bg-slate-900">
              <nav role="tablist" aria-label="Organization sections" className="no-scrollbar flex gap-1 overflow-x-auto py-1.5">
                {TABS.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(t.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${active ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                    >
                      <Icon className="h-4 w-4" />
                      {t.label}
                      {t.id === "team" && pendingInvitesCount > 0 && (
                        <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/20" : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"}`}>{pendingInvitesCount}</span>
                      )}
                      {t.id === "verification" && selectedOrg?.verificationStatus !== "VERIFIED" && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                    </button>
                  );
                })}
              </nav>
            </div>

            {tab === "team" && (
              <div className="grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                {canManageTeam && (
                  <div className="flex min-w-0 flex-col gap-3 sm:gap-4 xl:order-2">
                      <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <UserPlus className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                            <h2 className="text-xs sm:text-sm font-black text-slate-950 dark:text-white">Invite employee</h2>
                          </div>
                          {isBeyondFree && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Extra seats need credits
                            </span>
                          )}
                        </div>

                        {!canInviteMore ? (
                          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300">
                            <p className="font-semibold">Recharge credits to add more members</p>
                            <p className="mt-1 text-amber-700 dark:text-amber-400">
                              Your organization has reached the {freeSeats} free members limit. Each additional member needs {costPerExtraMember} more credits held in your organization wallet (Current balance: {orgCredits} credits).
                            </p>
                            <div className="mt-2.5">
                              <Link
                                href={`/pricing?tab=organization&orgId=${selectedOrg.id}`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-amber-800 transition"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                Recharge Credits
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <form onSubmit={inviteUserToOrg} className="mt-3 space-y-2.5">
                            {isBeyondFree && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                First {freeSeats} members are free. Each extra member needs {costPerExtraMember} credits held in the organization wallet; credits aren&apos;t deducted for seats.
                              </p>
                            )}
                            <label className="block">
                              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Email address</span>
                              <input
                                type="email"
                                value={inviteEmail}
                                onChange={(event) => setInviteEmail(event.target.value)}
                                required
                                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                placeholder="colleague@company.com"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Role</span>
                              <Select value={memberRole} onValueChange={(v) => setMemberRole(v as Exclude<OrganizationRole, "OWNER">)}>
                                <SelectTrigger size="sm" className="mt-1 w-full text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>{assignableRoleOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                              </Select>
                            </label>
                            <button
                              type="submit"
                              disabled={isInvitingMember || !canManageTeam || !selectedOrg?.id || !inviteEmail.trim()}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                            >
                              {isInvitingMember ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MailPlus className="h-3.5 w-3.5" />}
                              Send invite
                            </button>
                          </form>
                        )}

                        {/* Invite feedback & link copy box */}
                        {inviteSuccessMsg && (
                          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/90 p-3 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-200">
                            <div className="flex items-start gap-2.5">
                              <MailCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1 space-y-2">
                                <p className="font-bold leading-snug">{inviteSuccessMsg}</p>
                                {lastInviteLink && (
                                  <div className="space-y-1">
                                    <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                                      Direct join link:
                                    </p>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        readOnly
                                        value={lastInviteLink}
                                        className="w-full rounded-lg border border-emerald-300/80 bg-white px-2.5 py-1 text-[11px] text-slate-800 select-all outline-none dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => copyInviteLink(lastInviteLink)}
                                        className="inline-flex items-center gap-1 shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs hover:bg-emerald-700 transition"
                                      >
                                        {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                        <span>{copiedLink ? "Copied" : "Copy"}</span>
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </section>

                      <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <MailPlus className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                            <h2 className="text-xs sm:text-sm font-black text-slate-950 dark:text-white">Pending invites</h2>
                          </div>
                          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                            {invitations.filter((invite) => invite.status === "PENDING").length}
                          </span>
                        </div>

                        <div className="mt-2.5 space-y-2">
                          {invitations.filter((invite) => invite.status === "PENDING").map((invite) => {
                            const isResending = resendingId === invite.id;
                            const isResent = resendSuccessId === invite.id;
                            return (
                              <div key={invite.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-850">
                                <div className="flex flex-col gap-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-black text-slate-900 dark:text-white">
                                        {invite.email || invite.mobileNumber}
                                      </p>
                                      <div className="mt-0.5 flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                                          {roleLabel(invite.roleName)}
                                        </span>
                                        <span>·</span>
                                        <span>Expires {new Date(invite.expiresAt).toLocaleDateString()}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                                    {invite.email && (
                                      <button
                                        type="button"
                                        onClick={() => handleResendInvitation(invite.id, invite.email)}
                                        disabled={isResending || isResent}
                                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold transition shadow-2xs ${
                                          isResent
                                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                        }`}
                                        title="Resend invitation email with joining link"
                                      >
                                        {isResending ? (
                                          <Loader2 className="h-3 w-3 animate-spin text-rose-600" />
                                        ) : isResent ? (
                                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                        ) : (
                                          <Send className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                                        )}
                                        <span>{isResending ? "Sending..." : isResent ? "Sent!" : "Resend email"}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => revokePendingInvitation(invite.id)}
                                      disabled={isRevokingInvitation}
                                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                    >
                                      Revoke
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                          {!isInvitationsFetching && invitations.filter((invite) => invite.status === "PENDING").length === 0 && (
                            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-850 dark:text-slate-400">
                              No pending invitations.
                            </p>
                          )}
                        </div>
                      </section>
                  </div>
                )}
                <div className="min-w-0 xl:order-1">
                  <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-col gap-2 border-b border-slate-200 p-3.5 sm:p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="text-sm sm:text-base font-black text-slate-950 dark:text-white">{selectedOrg?.name || "Organization team"} ({members.length})</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Team members and permissions inside this workspace.
                        </p>
                      </div>
                      <Link
                        href={selectedOrg?.id ? `/post-property-free?orgId=${selectedOrg.id}` : "/post-property-free"}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 self-start sm:self-auto"
                      >
                        Post under org
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>

                    {/* Mobile Card View for Team Members */}
                    <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
                      {members.map((member) => {
                        const role = member.role?.name || "MEMBER";
                        const isOwner = role === "OWNER";
                        return (
                          <div key={member.id} className="p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {memberName(member).slice(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-bold text-slate-950 dark:text-white max-w-[170px]">{memberName(member)}</p>
                                  <p className="text-[10px] text-slate-400">ID #{member.id}</p>
                                </div>
                              </div>
                              {isOwner ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300">
                                  <Crown className="h-3 w-3" />
                                  Owner
                                </span>
                              ) : (
                                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${roleTone[role] || roleTone.VIEWER}`}>
                                  {roleLabel(role)}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/50 p-2 rounded-lg">
                              {member.user?.mobileNumber && <span>📞 {member.user.mobileNumber}</span>}
                              {member.user?.email && <span className="truncate max-w-[190px]">✉️ {member.user.email}</span>}
                              {!member.user?.mobileNumber && !member.user?.email && <span>No contact added</span>}
                            </div>

                            {!isOwner && canManageTeam && (
                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <Select value={role} onValueChange={(v) => changeRole(member, v as OrganizationRole)} disabled={isUpdatingMember}>
                                  <SelectTrigger size="sm" className="text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>{assignableRoleOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                                </Select>

                                <div className="flex items-center gap-1.5">
                                  {canTransferOwner && (
                                    <button
                                      type="button"
                                      onClick={() => transferOwnership(member)}
                                      disabled={isTransferringOwner}
                                      className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300"
                                    >
                                      Make Owner
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setMemberToDelete(member)}
                                    disabled={isRemovingMember}
                                    className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/80 dark:bg-rose-950/60 dark:text-rose-300"
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {!isMembersLoading && members.length === 0 && (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No team members returned for this organization.
                        </div>
                      )}
                    </div>

                    {/* Desktop Table for Team Members */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-[0.1em] text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                          <tr>
                            <th className="px-4 py-3 font-bold">Employee</th>
                            <th className="px-4 py-3 font-bold">Contact</th>
                            <th className="px-4 py-3 font-bold">Role & Permissions</th>
                            <th className="px-4 py-3 text-right font-bold">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {members.map((member) => {
                            const role = member.role?.name || "MEMBER";
                            const isOwner = role === "OWNER";
                            return (
                              <tr key={member.id} className="align-middle hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                                <td className="px-4 py-3.5">
                                  <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                      {memberName(member).slice(0, 2).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="truncate font-bold text-slate-950 dark:text-white max-w-[160px]">{memberName(member)}</p>
                                      <p className="text-xs text-slate-500 dark:text-slate-400">Member ID #{member.id}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 text-xs">
                                  <p className="font-semibold text-slate-900 dark:text-slate-200">{member.user?.mobileNumber || "Mobile not added"}</p>
                                  <p className="text-slate-400 dark:text-slate-500 truncate max-w-[150px]">{member.user?.email || "Email not added"}</p>
                                </td>
                                <td className="px-4 py-3.5">
                                  {isOwner ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300">
                                      <Crown className="h-3 w-3" />
                                      Owner
                                    </span>
                                  ) : canManageTeam ? (
                                    <div className="flex items-center gap-2">
                                      <Select value={role} onValueChange={(v) => changeRole(member, v as OrganizationRole)} disabled={isUpdatingMember}>
                                        <SelectTrigger size="sm" className="text-xs"><SelectValue /></SelectTrigger>
                                        <SelectContent>{assignableRoleOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                                      </Select>
                                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${roleTone[role] || roleTone.VIEWER}`}>
                                        {roleLabel(role)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${roleTone[role] || roleTone.VIEWER}`}>
                                      {roleLabel(role)}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-right">
                                  <div className="flex justify-end items-center gap-2">
                                    {canTransferOwner && !isOwner && (
                                      <button
                                        type="button"
                                        onClick={() => transferOwnership(member)}
                                        disabled={isTransferringOwner}
                                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs font-bold text-amber-700 transition hover:border-amber-300 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300"
                                        aria-label={`Transfer ownership to ${memberName(member)}`}
                                        title="Transfer organization ownership"
                                      >
                                        <Crown className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">Make Owner</span>
                                      </button>
                                    )}
                                    {!isOwner && canManageTeam ? (
                                      <button
                                        type="button"
                                        onClick={() => setMemberToDelete(member)}
                                        disabled={isRemovingMember}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/80 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60"
                                        aria-label={`Remove ${memberName(member)}`}
                                        title="Remove from organization"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        <span>Remove</span>
                                      </button>
                                    ) : isOwner ? (
                                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                        Owner
                                      </span>
                                    ) : (
                                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                        —
                                      </span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}

                          {!isMembersLoading && members.length === 0 && (
                            <tr>
                              <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                                No team members returned for this organization.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              </div>
            )}

            {tab === "listings" && (
              <div className="grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0">
                  <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-col gap-2 border-b border-slate-200 p-3.5 sm:p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                        <div>
                          <h2 className="text-sm sm:text-base font-black text-slate-950 dark:text-white">Organization Properties ({orgProperties.length})</h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Listings published and managed under this organization workspace.
                          </p>
                        </div>
                      </div>
                      <Link
                        href={selectedOrg?.id ? `/dashboard/properties?scope=org&orgId=${selectedOrg.id}` : "/dashboard/properties?scope=org"}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                      >
                        View all in properties manager →
                      </Link>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {orgProperties.map((property: any) => (
                        <div key={property.id} className="flex flex-col gap-2.5 p-3 sm:p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                              <Building2 className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs sm:text-sm text-slate-950 dark:text-white truncate max-w-sm sm:max-w-md">
                                {property.title || `Property #${property.id}`}
                              </p>
                              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span>{property.locality ? `${property.locality}, ` : ""}{property.cityName || "India"}</span>
                                <span>·</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">{property.listingType || "SELL"}</span>
                                {property.price && (
                                  <>
                                    <span>·</span>
                                    <span className="font-bold text-rose-600 dark:text-rose-400">
                                      {formatMoney(property.price, property.currencyCode ?? property.countryCode)}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                            <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {property.status || "DRAFT"}
                            </span>
                            <Link
                              href={`/post-property-free?id=${property.id}`}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Edit
                            </Link>
                          </div>
                        </div>
                      ))}

                      {orgProperties.length === 0 && (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No listings currently attached to this organization. Click &quot;Post under org&quot; to create one.
                        </div>
                      )}
                    </div>
                  </section>
                </div>
                <div className="flex flex-col gap-3 sm:gap-4">
                  {canManageTeam ? (
                    <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                      <h2 className="text-sm font-black text-slate-950 dark:text-white">Add a listing</h2>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Listings you post here show your organization as the owner, and your team can manage them.</p>
                      <Link href={`/post-property-free?orgId=${selectedOrg?.id ?? ""}`} className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-rose-700">
                        <Plus className="h-3.5 w-3.5" /> Post property under {selectedOrg?.name ?? "organization"}
                      </Link>
                    </section>
                  ) : (
                    <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                        <h2 className="text-xs sm:text-sm font-black text-slate-950 dark:text-white">Your Workspace Access</h2>
                      </div>
                      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-850">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 dark:text-slate-400 font-medium">Assigned Role:</span>
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${roleTone[myRole || "VIEWER"] || roleTone.VIEWER}`}>
                            {roleLabel(myRole)}
                          </span>
                        </div>
                        <p className="mt-2 text-slate-600 dark:text-slate-300 leading-relaxed text-[11px] sm:text-xs">
                          {myRole === "AGENT"
                            ? "You can publish listings under this company brand, access shared contact unlock allowances, and manage your assigned inventory."
                            : myRole === "MANAGER"
                            ? "You can oversee team listings, manage assigned agents, and utilize shared team allowances."
                            : "You have view access to this organization workspace and its public properties."}
                        </p>
                      </div>
                      <div className="mt-3.5 space-y-2">
                        <Link
                          href={`/post-property-free?orgId=${selectedOrg?.id ?? ""}`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
                        >
                          <Building2 className="h-3.5 w-3.5" />
                          <span>Post property under org</span>
                        </Link>
                        <Link
                          href={selectedOrg?.id ? `/dashboard/properties?scope=org&orgId=${selectedOrg.id}` : "/dashboard/properties?scope=org"}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-750"
                        >
                          <span>View organization listings</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </section>
                  )}
                </div>
              </div>
            )}

            {tab === "credits" && selectedOrg && (
              <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
                <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                      <h2 className="text-xs sm:text-sm font-black text-slate-950 dark:text-white">Plan & Allowances</h2>
                    </div>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      {billingSummary?.activeSubscription?.plan?.name || "Free Organization"}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2.5 text-xs">
                    <div>
                      <div className="flex justify-between items-center font-semibold text-slate-700 dark:text-slate-300">
                        <span>Team Members</span>
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white">
                          {seatsUsed} in use {billableMembersCount > 0 ? `(${billableMembersCount} extra)` : "(Free)"}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{freeSeats} base members free</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">+1 seat per {costPerExtraMember} credits held</span>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                        {members.length} active + {pendingInvitesCount} pending invite{pendingInvitesCount === 1 ? "" : "s"}
                      </p>
                    </div>

                    <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                      <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                        <span>Contact Unlocks</span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">{billingSummary?.credits ?? 0} available</span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">Shared common pool with Owner wallet</p>
                    </div>

                    <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                      <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                        <span>Active Listings</span>
                        <span>{billingSummary?.allowances?.listings?.current ?? orgProperties.length} / {billingSummary?.allowances?.listings?.limit ?? 5}</span>
                      </div>
                    </div>

                    <div className="pt-1.5">
                      <Link
                        href={`/pricing?tab=organization&orgId=${selectedOrg.id}`}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Upgrade Plan / Buy Packs
                      </Link>
                    </div>
                  </div>
                </section>
                  <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                      <h2 className="text-xs sm:text-sm font-black text-slate-950 dark:text-white">Shared Contact Unlocks</h2>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Contacts unlocked with organization allowance:</p>
                    <div className="mt-2.5 space-y-2">
                      {creditLedger.filter((item) => item.creditChange < 0).slice(0, 5).map((item) => (
                        <div key={item.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-850">
                          <div className="flex justify-between font-semibold text-slate-900 dark:text-white">
                            <span className="truncate">{item.meta?.propertyTitle ? item.meta.propertyTitle : `Property #${item.meta?.propertyId || ""}`}</span>
                            <span className="text-rose-600 font-bold dark:text-rose-400">{item.creditChange} credit</span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Unlocked by <strong className="text-slate-700 dark:text-slate-200">{item.user?.name || item.meta?.actorName || `User #${item.userId}`}</strong>
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">{new Date(item.createdAt).toLocaleString()}</p>
                        </div>
                      ))}
                      {creditLedger.filter((item) => item.creditChange < 0).length === 0 && (
                        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-850 dark:text-slate-400">
                          No contacts unlocked by team yet.
                        </p>
                      )}
                    </div>
                  </section>
              </div>
            )}

            {tab === "verification" && selectedOrg && (
              <div className="max-w-2xl">
                <OrgVerificationPanel org={selectedOrg} />
              </div>
            )}

            {tab === "settings" && selectedOrg && (
              <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
                <OrgSettingsPanel key={`${selectedOrg.id}-${selectedOrg.updatedAt ?? ""}`} org={selectedOrg} onLeft={() => setSelectedOrgId(null)} />
                  <details className="group rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                    <summary className="flex cursor-pointer items-center justify-between text-xs sm:text-sm font-black text-slate-950 dark:text-white list-none select-none">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Role permissions guide</span>
                      </div>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-90" />
                    </summary>
                    <div className="mt-3 space-y-2">
                      {roleOptions.map((role) => (
                        <div key={role.value} className="rounded-lg border border-slate-100 bg-slate-50 p-2 text-xs dark:border-slate-800 dark:bg-slate-850">
                          <p className="font-bold text-slate-900 dark:text-white">{role.label}</p>
                          <p className="mt-0.5 text-slate-500 dark:text-slate-400">{role.description}</p>
                        </div>
                      ))}
                    </div>
                  </details>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Remove Member Confirmation Modal */}
      {memberToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/60">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-950 dark:text-white">Remove Team Member</h3>
            </div>
            
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Are you sure you want to remove <strong>{memberName(memberToDelete)}</strong> ({roleLabel(memberToDelete.role?.name)}) from <strong>{selectedOrg?.name}</strong>?
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-500">
              They will immediately lose access to organization listings, shared contact unlocking credits, and team workspace tools.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setMemberToDelete(null)}
                disabled={isRemovingMember}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteMember(memberToDelete)}
                disabled={isRemovingMember}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
              >
                {isRemovingMember ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Remove Member
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function OrganizationDashboardPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading organization workspace...</div>}>
      <OrganizationDashboardContent />
    </React.Suspense>
  );
}
