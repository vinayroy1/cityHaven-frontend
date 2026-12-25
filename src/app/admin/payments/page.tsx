"use client";

import { formatPlanPrice } from "@/lib/billing/planPrice";
import React, { useState } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdmin } from "@/features/admin/adminStore";
import { downloadExport, recordsApi, type AdminCreditEntry, type AdminTransaction } from "@/features/admin/manageApi";
import { AdminPageHeader, buttonClass, CountPill, ErrorBanner, ExportButton, Pager, SearchBox, tableHeadClass, useServerList } from "@/features/admin/ui";
import { formatDateSafe, useIsMounted } from "@/features/admin/dateUtils";

const PAGE_SIZE = 50;
const TX_TYPES = ["ALL", "CREDIT_PURCHASE", "SUBSCRIPTION", "PROPERTY_VIEW", "REFUND"];
const CREDIT_REASONS = ["ALL", "CONTACT_UNLOCK", "PURCHASE", "BONUS", "PROPERTY_BOOST", "ADJUSTMENT", "EXPIRY"];
const label = (s: string) => s.replace(/_/g, " ").toLowerCase();

function UserCell({ user, id }: { user: { id: number; name: string | null; mobileNumber: string | null; email: string | null } | null; id: number | null }) {
  if (!user) return <span className="text-slate-400">{id ? `#${id}` : "—"}</span>;
  return (
    <>
      <Link href={`/admin/users/${user.id}`} className="font-medium hover:text-rose-600">{user.name || `User #${user.id}`}</Link>
      <div className="text-[10px] font-mono text-slate-400">{user.mobileNumber || user.email}</div>
    </>
  );
}

export default function AdminPaymentsPage() {
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const [tab, setTab] = useState<"tx" | "credits">("tx");
  const [q, setQ] = useState("");
  const [type, setType] = useState("ALL");
  const [page, setPage] = useState(1);
  const params = { q, type, page, pageSize: PAGE_SIZE };
  const tx = useServerList(tab === "tx" ? params : null, (p) => (p ? recordsApi.transactions(p) : Promise.resolve(null)));
  const credits = useServerList(tab === "credits" ? params : null, (p) => (p ? recordsApi.creditLedger(p) : Promise.resolve(null)));
  const active = tab === "tx" ? tx : credits;
  const types = tab === "tx" ? TX_TYPES : CREDIT_REASONS;

  const switchTab = (next: "tx" | "credits") => {
    setTab(next);
    setType("ALL");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Wallet}
        title="Payments & credits"
        subtitle="Every payment and every credit movement (unlocks, bonuses, boosts, admin adjustments). Search by user #id, mobile, email, name or payment reference."
        right={
          <>
            <CountPill label="Matching" value={active.data?.total ?? 0} />
            {tab === "tx" && tx.data && ((tx.data as { totalsByCurrency?: { currency: string; amount: number }[] }).totalsByCurrency ?? []).map((t) => (
              <CountPill key={t.currency} label={`Total ${t.currency}`} value={Math.round(t.amount)} />
            ))}
            <ExportButton visible={hasPermission("DATA_EXPORT")} onExport={() => downloadExport(tab === "tx" ? "transactions" : "credit-ledger", { q, type })} />
          </>
        }
      />
      <div className="flex flex-wrap gap-2">
        <button onClick={() => switchTab("tx")} className={tab === "tx" ? buttonClass("primary") : buttonClass()}>Payments</button>
        <button onClick={() => switchTab("credits")} className={tab === "credits" ? buttonClass("primary") : buttonClass()}>Credit ledger</button>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBox placeholder="Search user #id, mobile, email, name or payment reference..." onSearch={(v) => { setQ(v); setPage(1); }} />
        <Select value={type} onValueChange={(v) => { setType(v); setPage(1); }}>
          <SelectTrigger className="sm:w-48 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {types.map((t) => <SelectItem key={t} value={t}>{t === "ALL" ? "All types" : label(t)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {active.error && <ErrorBanner message={active.error} onRetry={active.reload} />}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={tableHeadClass}>
              {tab === "tx" ? (
                <tr><th className="py-3 px-4">Date</th><th className="py-3 px-4">User</th><th className="py-3 px-4">Type</th><th className="py-3 px-4">Reference</th><th className="py-3 px-4 text-right">Amount</th></tr>
              ) : (
                <tr><th className="py-3 px-4">Date</th><th className="py-3 px-4">User</th><th className="py-3 px-4">Reason</th><th className="py-3 px-4">Note</th><th className="py-3 px-4 text-right">Credits</th></tr>
              )}
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/60 ${active.loading ? "opacity-60" : ""}`}>
              {!active.data?.items.length ? (
                <tr><td colSpan={5} className="py-12 text-center text-slate-400">{active.loading ? "Loading..." : "Nothing matches."}</td></tr>
              ) : tab === "tx" ? (
                (tx.data!.items as AdminTransaction[]).map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{mounted ? formatDateSafe(t.createdAt) : ""}</td>
                    <td className="py-3 px-4"><UserCell user={t.user} id={t.userId} /></td>
                    <td className="py-3 px-4">{label(t.type)}</td>
                    <td className="py-3 px-4 font-mono text-[11px]">{t.referenceId || "—"}</td>
                    <td className={`py-3 px-4 text-right font-semibold ${t.type === "REFUND" ? "text-rose-600" : ""}`}>{formatPlanPrice(t.amount, t.currencyCode || undefined)}</td>
                  </tr>
                ))
              ) : (
                (credits.data!.items as AdminCreditEntry[]).map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{mounted ? formatDateSafe(c.createdAt) : ""}</td>
                    <td className="py-3 px-4"><UserCell user={c.user} id={c.userId} /></td>
                    <td className="py-3 px-4">{label(c.reason)}</td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{String(c.meta?.adminReason ?? c.meta?.note ?? c.meta?.source ?? "")}</td>
                    <td className={`py-3 px-4 text-right font-mono font-semibold ${c.creditChange > 0 ? "text-emerald-600" : "text-rose-600"}`}>{c.creditChange > 0 ? `+${c.creditChange}` : c.creditChange}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={active.data?.total ?? 0} loading={active.loading} onPage={setPage} />
      </div>
    </div>
  );
}
