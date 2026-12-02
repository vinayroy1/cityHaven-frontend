"use client";

import React, { useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdmin } from "@/features/admin/adminStore";
import { downloadExport, recordsApi } from "@/features/admin/manageApi";
import { AdminPageHeader, CountPill, ErrorBanner, ExportButton, Pager, SearchBox, tableHeadClass, useServerList } from "@/features/admin/ui";
import { formatDateSafe, formatTimeSafe, useIsMounted } from "@/features/admin/dateUtils";

const PAGE_SIZE = 50;
const TARGETS = ["ALL", "USER", "PROPERTY", "ADVISOR", "FLATMATE_LISTING", "STAY", "PROJECT", "LOCALITY", "CITY", "ORGANIZATION", "BILLING", "STAFF", "DISPUTE", "SETTING"];

/** Link from an audit row to the record it changed, where an admin page exists. */
function targetHref(type: string, id: string): string | null {
  const paths: Record<string, string> = {
    USER: "users",
    PROPERTY: "property-listings",
    ADVISOR: "advisors",
    FLATMATE_LISTING: "flatmates",
    STAY: "stays",
    PROJECT: "projects",
    LOCALITY: "localities",
    CITY: "cities",
  };
  return paths[type] && /^\d+$/.test(id) ? `/admin/${paths[type]}/${id}` : null;
}

export default function AdminAuditPage() {
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const [q, setQ] = useState("");
  const [targetType, setTargetType] = useState("ALL");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useServerList({ q, targetType, page, pageSize: PAGE_SIZE }, recordsApi.audit);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={History}
        title="Audit trail"
        subtitle="Every admin action, newest first, with who did it, why, and what changed. Search by staff name or email, action, reason, or record id."
        right={
          <>
            <CountPill label="Matching" value={data?.total ?? 0} />
            <ExportButton visible={hasPermission("DATA_EXPORT")} onExport={() => downloadExport("audit", { q })} />
          </>
        }
      />
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBox placeholder="Search staff, action, reason or record id..." onSearch={(v) => { setQ(v); setPage(1); }} />
        <Select value={targetType} onValueChange={(v) => { setTargetType(v); setPage(1); }}>
          <SelectTrigger className="sm:w-52 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {TARGETS.map((t) => <SelectItem key={t} value={t}>{t === "ALL" ? "All record types" : t.replace(/_/g, " ").toLowerCase()}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {error && <ErrorBanner message={error} onRetry={reload} />}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-3 px-4">When</th>
                <th className="py-3 px-4">Staff</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Record</th>
                <th className="py-3 px-4">Reason & changes</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/60 ${loading ? "opacity-60" : ""}`}>
              {!data?.items.length ? (
                <tr><td colSpan={5} className="py-12 text-center text-slate-400">{loading ? "Loading..." : "No actions match."}</td></tr>
              ) : (
                data.items.map((log) => {
                  const href = targetHref(log.targetType, log.targetId);
                  const changes = (log.details as { changes?: Record<string, { from: unknown; to: unknown }> } | null)?.changes;
                  return (
                    <tr key={log.id} className="align-top">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {mounted ? `${formatDateSafe(log.createdAt)} ${formatTimeSafe(log.createdAt)}` : ""}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{log.actorName}</div>
                        <div className="text-[10px] text-slate-400">{log.actorRole.replace(/_/g, " ").toLowerCase()}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400">{log.action}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {href ? <Link href={href} className="hover:text-rose-600 underline-offset-2 hover:underline">{log.targetType.toLowerCase()} #{log.targetId}</Link> : `${log.targetType.toLowerCase()} ${log.targetId}`}
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <div className="text-slate-600 dark:text-slate-300">{log.reason || "—"}</div>
                        {changes && (
                          <div className="mt-1 font-mono text-[10px] text-slate-500 space-y-0.5">
                            {Object.entries(changes).map(([f, c]) => <div key={f}>{f}: {String(c.from ?? "—")} → {String(c.to ?? "—")}</div>)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} loading={loading} onPage={setPage} />
      </div>
    </div>
  );
}
