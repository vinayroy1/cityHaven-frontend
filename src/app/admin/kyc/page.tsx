"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Eye, IdCard } from "lucide-react";
import { useAdmin } from "@/features/admin/adminStore";
import { kycAdminApi, type AdminKycDocument, type KycStatus } from "@/features/admin/manageApi";
import { AdminPageHeader, buttonClass, CountPill, ErrorBanner, errorMessage, ReasonDialog, StatusPill, tableHeadClass, useServerList } from "@/features/admin/ui";
import { formatDateSafe, useIsMounted } from "@/features/admin/dateUtils";

const TABS: { label: string; status?: KycStatus }[] = [
  { label: "Pending", status: "PENDING" },
  { label: "Under review", status: "UNDER_REVIEW" },
  { label: "Approved", status: "APPROVED" },
  { label: "Rejected", status: "REJECTED" },
  { label: "All" },
];

export default function AdminKycPage() {
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const canReview = hasPermission("ORG_VERIFY");
  const [tab, setTab] = useState(0);
  const { data, loading, error, reload } = useServerList(TABS[tab].status ?? "", (s: string) => kycAdminApi.list((s || undefined) as KycStatus | undefined));
  const [decision, setDecision] = useState<{ doc: AdminKycDocument; status: KycStatus } | null>(null);
  const [viewError, setViewError] = useState<string | null>(null);

  const view = async (id: number) => {
    setViewError(null);
    try {
      const { url } = await kycAdminApi.viewUrl(id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setViewError(errorMessage(err, "Could not open the document"));
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={IdCard}
        title="KYC documents"
        subtitle="Identity documents uploaded by users. Approving one marks the user KYC verified. Every view and decision is audited."
        right={<CountPill label="Shown" value={data?.length ?? 0} />}
      />
      <div className="flex flex-wrap gap-2">
        {TABS.map((t, i) => (
          <button key={t.label} onClick={() => setTab(i)} className={i === tab ? buttonClass("primary") : buttonClass()}>
            {t.label}
          </button>
        ))}
      </div>
      {(error || viewError) && <ErrorBanner message={(error || viewError)!} onRetry={error ? reload : undefined} />}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className={tableHeadClass}>
            <tr>
              <th className="py-3 px-4">User</th>
              <th className="py-3 px-4">Document</th>
              <th className="py-3 px-4">Uploaded</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Review</th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/60 ${loading ? "opacity-60" : ""}`}>
            {!data?.length ? (
              <tr><td colSpan={5} className="py-12 text-center text-slate-400">{loading ? "Loading..." : "No documents here."}</td></tr>
            ) : (
              data.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 px-4">
                    <Link href={`/admin/users/${d.user.id}`} className="font-semibold hover:text-rose-600">{d.user.name || `User #${d.user.id}`}</Link>
                    <div className="text-[10px] font-mono text-slate-400">{d.user.mobileNumber || d.user.email}</div>
                  </td>
                  <td className="py-3 px-4">{d.type.replace(/_/g, " ").toLowerCase()}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{mounted ? formatDateSafe(d.createdAt) : ""}</td>
                  <td className="py-3 px-4">
                    <StatusPill status={d.status} />
                    {d.rejectionReason && <div className="text-[10px] text-slate-400 mt-1">{d.rejectionReason}</div>}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                    <button onClick={() => void view(d.id)} className={buttonClass()}><Eye className="w-3.5 h-3.5" /> View</button>
                    {canReview && d.status !== "APPROVED" && <button onClick={() => setDecision({ doc: d, status: "APPROVED" })} className={buttonClass("ok")}>Approve</button>}
                    {canReview && d.status !== "REJECTED" && <button onClick={() => setDecision({ doc: d, status: "REJECTED" })} className={buttonClass("danger")}>Reject</button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {decision && (
        <ReasonDialog
          title={decision.status === "APPROVED" ? "Approve KYC document" : "Reject KYC document"}
          description={`${decision.doc.type.replace(/_/g, " ").toLowerCase()} of ${decision.doc.user.name || `user #${decision.doc.user.id}`}.${decision.status === "REJECTED" ? " The reason is shown to the user." : ""}`}
          confirmLabel={decision.status === "APPROVED" ? "Approve" : "Reject"}
          tone={decision.status === "APPROVED" ? "ok" : "danger"}
          requireReason={decision.status === "REJECTED"}
          onConfirm={async (reason) => {
            await kycAdminApi.review(decision.doc.id, decision.status, reason || undefined);
            reload();
          }}
          onClose={() => setDecision(null)}
        />
      )}
    </div>
  );
}
