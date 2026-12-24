"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { bulkApi, downloadExport } from "@/features/admin/manageApi";
import { BulkBar, bulkSummary, buttonClass, ExportButton, ReasonDialog } from "@/features/admin/ui";
import { useAdmin } from "@/features/admin/adminStore";
import { adminApi } from "@/features/admin/api";
import type { UserAccountItem, UserAccountStatus, UserListPage } from "@/features/admin/types";
import { useIsMounted, formatDateSafe } from "@/features/admin/dateUtils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users2,
  Search,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { DISPLAY_LOCALE } from "@/lib/locale";

const PAGE_SIZE = 25;
type Action = "SUSPENDED" | "BLOCKED" | "ACTIVE";
type StatusFilter = "ALL" | UserAccountStatus;

const ACTION_COPY: Record<Action, { title: string; confirm: string; button: string }> = {
  SUSPENDED: { title: "Suspend account", confirm: "Confirm suspension", button: "bg-amber-600 hover:bg-amber-500" },
  BLOCKED: { title: "Block account", confirm: "Confirm block", button: "bg-rose-600 hover:bg-rose-500" },
  ACTIVE: { title: "Restore account", confirm: "Confirm restore", button: "bg-emerald-600 hover:bg-emerald-500" },
};

function errorMessage(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string } | null;
  return e?.response?.data?.message || e?.message || fallback;
}

const STATUS_BADGE: Record<UserAccountStatus, string> = {
  ACTIVE: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20",
  SUSPENDED: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/20",
  BLOCKED: "bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/20",
};

export default function AdminUsersPage() {
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const canModerate = hasPermission("USER_STATUS_UPDATE");

  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  // One result per request key; while the shown result is for another key, the list is loading.
  const [result, setResult] = useState<{ key: string; data?: UserListPage; error?: string } | null>(null);
  const requestKey = JSON.stringify({ query, statusFilter, page, reloadNonce });
  const data = result?.data ?? null;
  const loading = result?.key !== requestKey;
  const loadError = !loading ? (result?.error ?? null) : null;

  const [selectedUser, setSelectedUser] = useState<UserAccountItem | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkStatus, setBulkStatus] = useState<Action | null>(null);

  // Search runs on the server; wait for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listUsers({
        q: query || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        page,
        pageSize: PAGE_SIZE,
      })
      .then(
        (page) => !cancelled && setResult({ key: requestKey, data: page }),
        (err: unknown) =>
          !cancelled && setResult((prev) => ({ key: requestKey, data: prev?.data, error: errorMessage(err, "Could not load users") })),
      );
    return () => {
      cancelled = true;
    };
  }, [query, statusFilter, page, requestKey]);

  const openAction = (user: UserAccountItem, next: Action) => {
    setSelectedUser(user);
    setAction(next);
    setReason("");
    setActionError(null);
  };

  const closeAction = () => {
    setSelectedUser(null);
    setAction(null);
    setActionError(null);
  };

  const handleConfirm = async () => {
    if (!selectedUser || !action) return;
    if (action !== "ACTIVE" && reason.trim().length < 3) {
      setActionError("Give a reason (at least 3 characters). It is saved in the audit log.");
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      await adminApi.updateUserStatus(selectedUser.id, action, reason.trim() || undefined);
      setResult((prev) =>
        prev?.data
          ? {
              ...prev,
              data: {
                ...prev.data,
                items: prev.data.items.map((u) =>
                  u.id === selectedUser.id
                    ? { ...u, status: action, suspensionReason: action === "ACTIVE" ? undefined : reason.trim() }
                    : u,
                ),
              },
            }
          : prev,
      );
      setSuccessMsg(`${selectedUser.name} (#${selectedUser.id}) is now ${action.toLowerCase()}.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      closeAction();
    } catch (err) {
      setActionError(errorMessage(err, "Could not update the account"));
    } finally {
      setSaving(false);
    }
  };

  const pageIds = data?.items.filter((u) => !u.isStaff).map((u) => u.id) ?? [];
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const toggle = (id: number) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstRow = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users2 className="w-6 h-6 text-rose-500" />
            Customer accounts
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Search every account by ID, mobile, email or name. Suspended and blocked accounts are signed out and cannot sign in.
          </p>
        </div>

        <div className="flex items-center gap-2">
        <ExportButton visible={hasPermission("DATA_EXPORT")} onExport={() => downloadExport("users")} />
        <div className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 font-mono shadow-sm">
          {statusFilter === "ALL" && !query ? "Total accounts" : "Matching"}:{" "}
          <span className="text-rose-600 dark:text-rose-400 font-bold">{total.toLocaleString(DISPLAY_LOCALE)}</span>
        </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/60 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by account ID (#123), mobile, email or name..."
            className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-rose-500 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition shadow-sm"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v as StatusFilter);
            setPage(1);
          }}
        >
          <SelectTrigger className="sm:w-44 text-xs">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="SUSPENDED">Suspended</SelectItem>
            <SelectItem value="BLOCKED">Blocked</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {canModerate && (
        <BulkBar count={selected.length} onClear={() => setSelected([])}>
          <button onClick={() => setBulkStatus("SUSPENDED")} className={buttonClass("warn")}>Suspend</button>
          <button onClick={() => setBulkStatus("BLOCKED")} className={buttonClass("danger")}>Block</button>
          <button onClick={() => setBulkStatus("ACTIVE")} className={buttonClass("ok")}>Restore</button>
        </BulkBar>
      )}

      {loadError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> {loadError}
          </span>
          <button onClick={() => setReloadNonce((n) => n + 1)} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Users table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
              <tr>
                {canModerate && (
                  <th className="py-3.5 pl-4 w-8">
                    <input type="checkbox" aria-label="Select page" checked={allOnPage} onChange={() => setSelected((prev) => (allOnPage ? prev.filter((id) => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])]))} className="h-4 w-4 accent-rose-600" />
                  </th>
                )}
                <th className="py-3.5 px-4">Name & ID</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Listings & orgs</th>
                <th className="py-3.5 px-4">Credits</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {loading && !data ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Loading accounts...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    No accounts match this search.
                  </td>
                </tr>
              ) : (
                data.items.map((user) => (
                  <tr key={user.id} className={`hover:bg-slate-50 dark:hover:bg-slate-850/60 transition ${loading ? "opacity-60" : ""}`}>
                    {canModerate && (
                      <td className="py-3.5 pl-4">
                        {!user.isStaff && <input type="checkbox" aria-label={`Select #${user.id}`} checked={selected.includes(user.id)} onChange={() => toggle(user.id)} className="h-4 w-4 accent-rose-600" />}
                      </td>
                    )}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <Link href={`/admin/users/${user.id}`} className="hover:text-rose-600 hover:underline">
                          {user.name}
                        </Link>
                        {user.isKycVerified && (
                          <span title="KYC verified">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                          </span>
                        )}
                        {user.isStaff && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-300 text-[10px] font-semibold">
                            Staff
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                        #{user.id} • Joined {mounted ? formatDateSafe(user.createdAt) : ""}
                        {user.lastLoginAt && mounted ? ` • Last login ${formatDateSafe(user.lastLoginAt)}` : ""}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono">
                      <div className="text-slate-800 dark:text-slate-200">{user.mobileNumber || "No mobile"}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {user.email || "No email"}
                        {user.email && (user.emailVerified ? " • verified" : " • unverified")}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 dark:text-slate-200">{user.listingsCount} listings</div>
                      <div className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                        {user.organizationsCount > 0 ? `${user.organizationsCount} organizations` : "Personal"}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-emerald-600 dark:text-emerald-400 font-semibold">{user.credits}</td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[user.status]}`}
                        title={user.suspensionReason}
                      >
                        {user.status.charAt(0) + user.status.slice(1).toLowerCase()}
                      </span>
                      {user.suspensionReason && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 max-w-48 truncate" title={user.suspensionReason}>
                          {user.suspensionReason}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {!canModerate ? null : user.status === "ACTIVE" ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => openAction(user, "SUSPENDED")}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700/50 text-xs font-semibold transition cursor-pointer"
                          >
                            Suspend
                          </button>
                          <button
                            onClick={() => openAction(user, "BLOCKED")}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-700/50 text-xs font-semibold transition cursor-pointer"
                          >
                            Block
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => openAction(user, "ACTIVE")}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/50 text-xs font-semibold transition cursor-pointer"
                        >
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {firstRow.toLocaleString(DISPLAY_LOCALE)}–{lastRow.toLocaleString(DISPLAY_LOCALE)} of {total.toLocaleString(DISPLAY_LOCALE)}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono">
              {page} / {pageCount}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              disabled={page >= pageCount || loading}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation dialog */}
      {action && selectedUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">{ACTION_COPY[action].title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              <span className="text-slate-900 dark:text-white font-semibold">{selectedUser.name}</span> (#{selectedUser.id}
              {selectedUser.mobileNumber ? `, ${selectedUser.mobileNumber}` : ""})
              {action !== "ACTIVE" && " will be signed out everywhere and cannot sign in until restored."}
            </p>

            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Reason {action === "ACTIVE" ? "(optional)" : "(saved in the audit log)"}
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={action === "ACTIVE" ? "e.g. Verified with owner on call" : "e.g. Fake listing reported in ticket #4928"}
              className="w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 focus:border-rose-500 rounded-xl text-xs text-slate-900 dark:text-white outline-none"
            />

            {actionError && <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{actionError}</p>}

            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={closeAction}
                disabled={saving}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleConfirm()}
                disabled={saving}
                className={`px-4 py-2 font-semibold rounded-xl text-xs text-white disabled:opacity-60 inline-flex items-center gap-1.5 ${ACTION_COPY[action].button}`}
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {ACTION_COPY[action].confirm}
              </button>
            </div>
          </div>
        </div>
      )}
      {bulkStatus && (
        <ReasonDialog
          title={`${bulkStatus === "ACTIVE" ? "Restore" : bulkStatus === "BLOCKED" ? "Block" : "Suspend"} ${selected.length} accounts`}
          description="Each account is changed and audited separately. Staff accounts are skipped."
          confirmLabel="Apply"
          tone={bulkStatus === "ACTIVE" ? "ok" : "danger"}
          requireReason={bulkStatus !== "ACTIVE"}
          onConfirm={async (reason) => {
            const r = await bulkApi.userStatus({ ids: selected, status: bulkStatus, reason: reason || "Restored in bulk" });
            setSuccessMsg(bulkSummary(r));
            setSelected([]);
            setReloadNonce((n) => n + 1);
          }}
          onClose={() => setBulkStatus(null)}
        />
      )}
    </div>
  );
}
