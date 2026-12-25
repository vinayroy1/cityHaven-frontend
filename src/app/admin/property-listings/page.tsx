"use client";

import { formatMoneyShort } from "@/lib/money";
import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Building2, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { bulkApi, downloadExport, listingsApi, type ListingListParams, type ListingStatus } from "@/features/admin/manageApi";
import { useAdmin } from "@/features/admin/adminStore";
import { AdminPageHeader, BulkBar, bulkSummary, buttonClass, CountPill, ErrorBanner, ExportButton, Pager, ReasonDialog, SearchBox, StatusPill, tableHeadClass, useServerList } from "@/features/admin/ui";
import { formatDateSafe, useIsMounted } from "@/features/admin/dateUtils";

const PAGE_SIZE = 25;
const STATUSES: (ListingStatus | "ALL")[] = ["ALL", "ACTIVE", "DRAFT", "INACTIVE", "SOLD", "RENTED", "ARCHIVED"];

/** In the listing's own currency (India: ₹1.25 Cr / ₹45.5 L). */
function formatPrice(price: number | null, currency?: string | null) {
  if (!price) return "—";
  return formatMoneyShort(price, currency);
}

export default function AdminPropertyListingsPage() {
  return (
    <Suspense fallback={null}>
      <ListingsTable />
    </Suspense>
  );
}

function ListingsTable() {
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const ownerId = Number(useSearchParams().get("owner")) || undefined;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ListingStatus | "ALL">("ALL");
  const [trash, setTrash] = useState(false);
  const [page, setPage] = useState(1);

  const params: ListingListParams = { q, status, ownerId, deleted: trash ? "only" : undefined, page, pageSize: PAGE_SIZE };
  const { data, loading, error, reload } = useServerList(params, listingsApi.list);
  const [selected, setSelected] = useState<number[]>([]);
  const [bulk, setBulk] = useState<{ action: "status" | "delete" | "restore"; status?: ListingStatus } | null>(null);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const canBulk = hasPermission("PROPERTY_QC_SUSPEND");
  const pageIds = data?.items.map((l) => l.id) ?? [];
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const toggle = (id: number) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Building2}
        title={trash ? "Deleted listings" : ownerId ? `Listings of user #${ownerId}` : "All property listings"}
        subtitle="Search every listing by ID, title, locality, project, or owner mobile, email or name. Open one to edit, change status, move owner, delete or restore."
        right={
          <>
            <CountPill label={trash ? "In trash" : "Matching"} value={data?.total ?? 0} />
            <ExportButton visible={hasPermission("DATA_EXPORT")} onExport={() => downloadExport("listings")} />
            <button
              onClick={() => {
                setTrash((t) => !t);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                trash
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" /> {trash ? "Back to listings" : "Trash"}
            </button>
          </>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBox
          placeholder="Search by #id, title, locality, project, owner mobile / email / name..."
          onSearch={(value) => {
            setQ(value);
            setPage(1);
          }}
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as ListingStatus | "ALL");
            setPage(1);
          }}
        >
          <SelectTrigger className="sm:w-44 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s === "ALL" ? "All statuses" : s.charAt(0) + s.slice(1).toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {bulkMsg && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">{bulkMsg}</div>}
      {canBulk && (
        <BulkBar count={selected.length} onClear={() => setSelected([])}>
          {trash ? (
            <button onClick={() => setBulk({ action: "restore" })} className={buttonClass("ok")}>Restore</button>
          ) : (
            <>
              <button onClick={() => setBulk({ action: "status", status: "ACTIVE" })} className={buttonClass("ok")}>Make live</button>
              <button onClick={() => setBulk({ action: "status", status: "INACTIVE" })} className={buttonClass("warn")}>Unpublish</button>
              <button onClick={() => setBulk({ action: "delete" })} className={buttonClass("danger")}>Delete</button>
            </>
          )}
        </BulkBar>
      )}
      {error && <ErrorBanner message={error} onRetry={reload} />}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={tableHeadClass}>
              <tr>
                {canBulk && (
                  <th className="py-3 pl-4 w-8">
                    <input type="checkbox" aria-label="Select page" checked={allOnPage} onChange={() => setSelected((prev) => (allOnPage ? prev.filter((id) => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])]))} className="h-4 w-4 accent-rose-600" />
                  </th>
                )}
                <th className="py-3 px-4">Listing</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">{trash ? "Deleted" : "Posted"}</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300 ${loading ? "opacity-60" : ""}`}>
              {!data && loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading listings...
                  </td>
                </tr>
              ) : !data?.items.length ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No listings match.
                  </td>
                </tr>
              ) : (
                data.items.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-850/60">
                    {canBulk && (
                      <td className="py-3 pl-4">
                        <input type="checkbox" aria-label={`Select #${l.id}`} checked={selected.includes(l.id)} onChange={() => toggle(l.id)} className="h-4 w-4 accent-rose-600" />
                      </td>
                    )}
                    <td className="py-3 px-4 max-w-xs">
                      <Link href={`/admin/property-listings/${l.id}`} className="font-semibold text-slate-900 dark:text-white hover:text-rose-600 line-clamp-1">
                        {l.title}
                      </Link>
                      <div className="text-[10px] font-mono text-slate-400">
                        #{l.id} • {l.listingType} {l.resCom ? `• ${l.resCom.toLowerCase()}` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{l.locality || "—"}</div>
                      <div className="text-[10px] text-slate-400">{l.cityName}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold">{formatPrice(l.price, (l as { currencyCode?: string | null }).currencyCode)}</td>
                    <td className="py-3 px-4">
                      {l.owner ? (
                        <>
                          <div>{l.owner.name || `User #${l.owner.id}`}</div>
                          <div className="text-[10px] font-mono text-slate-400">{l.owner.mobileNumber || l.owner.email}</div>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 px-4 space-x-1">
                      <StatusPill status={l.deleted ? "DELETED" : l.status} />
                      {l.qcStatus === "PENDING" && <StatusPill status="PENDING" />}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {mounted ? formatDateSafe((trash ? l.deletedAt : l.createdAt) ?? l.updatedAt) : ""}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} loading={loading} onPage={setPage} />
      </div>
      {bulk && (
        <ReasonDialog
          title={bulk.action === "status" ? `Set ${selected.length} listings to ${bulk.status?.toLowerCase()}` : `${bulk.action === "delete" ? "Delete" : "Restore"} ${selected.length} listings`}
          description="Each listing is changed and audited separately; the result lists any that failed."
          confirmLabel="Apply"
          tone={bulk.action === "delete" ? "danger" : "primary"}
          onConfirm={async (reason) => {
            const r = await bulkApi.listings({ ids: selected, action: bulk.action, status: bulk.status, reason });
            setBulkMsg(bulkSummary(r));
            setSelected([]);
            reload();
          }}
          onClose={() => setBulk(null)}
        />
      )}
    </div>
  );
}
