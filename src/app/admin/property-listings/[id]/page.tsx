"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, ExternalLink, PencilLine, RotateCcw, Trash2, UserRoundCog } from "lucide-react";
import { useAdmin } from "@/features/admin/adminStore";
import { adminApi } from "@/features/admin/api";
import type { UserAccountItem } from "@/features/admin/types";
import { listingsApi, type AdminListingDetail, type ListingEdit, type ListingStatus } from "@/features/admin/manageApi";
import { AdminPageHeader, buttonClass, Card, ErrorBanner, inputClass, ReasonDialog, StatusPill, errorMessage, AuditHistory } from "@/features/admin/ui";
import { formatDateSafe, useIsMounted } from "@/features/admin/dateUtils";
import { PhotosLink } from "@/features/admin/PhotoManager";

const STATUS_ACTIONS: { status: ListingStatus; label: string; tone: "ok" | "warn" | "plain" }[] = [
  { status: "ACTIVE", label: "Make live", tone: "ok" },
  { status: "INACTIVE", label: "Unpublish", tone: "warn" },
  { status: "SOLD", label: "Mark sold", tone: "plain" },
  { status: "RENTED", label: "Mark rented", tone: "plain" },
];

const EDIT_FIELDS: { key: keyof ListingEdit; label: string; type: "text" | "number" | "textarea" }[] = [
  { key: "title", label: "Title", type: "text" },
  { key: "price", label: "Price (₹)", type: "number" },
  { key: "deposit", label: "Deposit (₹)", type: "number" },
  { key: "maintenance", label: "Maintenance (₹/month)", type: "number" },
  { key: "cityName", label: "City", type: "text" },
  { key: "subLocality", label: "Locality", type: "text" },
  { key: "societyOrProjectName", label: "Society / project", type: "text" },
  { key: "bedrooms", label: "Bedrooms", type: "number" },
  { key: "bathrooms", label: "Bathrooms", type: "number" },
  { key: "carpetArea", label: "Carpet area (sq ft)", type: "number" },
  { key: "description", label: "Description", type: "textarea" },
];

type Dialog =
  | { kind: "edit"; changes: ListingEdit }
  | { kind: "status"; status: ListingStatus }
  | { kind: "reassign"; owner: UserAccountItem }
  | { kind: "delete" }
  | { kind: "restore" };

function formToEdit(form: Record<string, string>, listing: AdminListingDetail): ListingEdit {
  const changes: Record<string, unknown> = {};
  for (const f of EDIT_FIELDS) {
    const raw = form[f.key] ?? "";
    const current = listing[f.key as keyof AdminListingDetail];
    const value = f.type === "number" ? (raw.trim() === "" ? null : Number(raw)) : raw.trim() === "" && f.key !== "title" ? null : raw.trim();
    if (f.type === "number" && value !== null && Number.isNaN(value)) continue;
    if ((current ?? null) !== value) changes[f.key] = value;
  }
  return changes as ListingEdit;
}

export default function AdminListingDetailPage() {
  const params = useParams();
  const id = Number(params?.id);
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const canEdit = hasPermission("PROPERTY_QC_REVIEW");

  const [listing, setListing] = useState<AdminListingDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [ownerQuery, setOwnerQuery] = useState("");
  const [ownerResults, setOwnerResults] = useState<UserAccountItem[]>([]);

  const applyListing = (l: AdminListingDetail) => {
    setListing(l);
    setForm(Object.fromEntries(EDIT_FIELDS.map((f) => [f.key, l[f.key as keyof AdminListingDetail] == null ? "" : String(l[f.key as keyof AdminListingDetail])])));
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    listingsApi.get(id).then(
      (l) => !cancelled && applyListing(l),
      (err: unknown) => !cancelled && setLoadError(errorMessage(err, "Could not load the listing")),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Owner search for "Move to another owner".
  useEffect(() => {
    const q = ownerQuery.trim();
    if (q.length < 3) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      adminApi
        .listUsers({ q, pageSize: 6 })
        .then((page) => !cancelled && setOwnerResults(page?.items ?? []))
        .catch(() => undefined);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ownerQuery]);

  if (loadError) return <ErrorBanner message={loadError} />;
  if (!listing) return <p className="text-xs text-slate-500">Loading listing #{id}...</p>;

  const pendingEdit = formToEdit(form, listing);
  const hasEdits = Object.keys(pendingEdit).length > 0;
  const owner = listing.owner;
  const publicUrl = `/properties/${listing.slug || listing.id}`;
  const fullEditUrl = owner
    ? `/admin/listings/create?type=PROPERTY&id=${listing.id}&ownerId=${owner.id}&ownerName=${encodeURIComponent(owner.name ?? "")}&ownerMobile=${encodeURIComponent(owner.mobileNumber ?? "")}&ownerEmail=${encodeURIComponent(owner.email ?? "")}`
    : null;

  const runDialog = async (reason: string) => {
    if (!dialog) return;
    let updated: AdminListingDetail;
    if (dialog.kind === "edit") updated = await listingsApi.edit(listing.id, { ...dialog.changes, reason });
    else if (dialog.kind === "status") updated = await listingsApi.edit(listing.id, { status: dialog.status, reason });
    else if (dialog.kind === "reassign") updated = await listingsApi.reassign(listing.id, dialog.owner.id, reason);
    else if (dialog.kind === "delete") updated = await listingsApi.remove(listing.id, reason);
    else updated = await listingsApi.restore(listing.id, reason);
    applyListing(updated);
    setOwnerQuery("");
    setOwnerResults([]);
  };

  return (
    <div className="space-y-6">
      <Link href="/admin/property-listings" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600">
        <ArrowLeft className="w-3.5 h-3.5" /> All listings
      </Link>

      <AdminPageHeader
        icon={Building2}
        title={listing.title}
        subtitle={`#${listing.id} • ${listing.listingType}${listing.resCom ? ` • ${listing.resCom.toLowerCase()}` : ""} • ${[listing.locality, listing.cityName].filter(Boolean).join(", ")}`}
        right={
          <>
            <StatusPill status={listing.deleted ? "DELETED" : listing.status} />
            <StatusPill status={listing.qcStatus} />
            {!listing.deleted && (
              <a href={publicUrl} target="_blank" rel="noreferrer" className={buttonClass()}>
                <ExternalLink className="w-3.5 h-3.5" /> View live
              </a>
            )}
            <PhotosLink kind="property" id={listing.id} label="Edit photos" />
            {canEdit && fullEditUrl && !listing.deleted && (
              <Link href={fullEditUrl} className={buttonClass("primary")}>
                <PencilLine className="w-3.5 h-3.5" /> Full edit (photos, amenities…)
              </Link>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card
            title="Quick edit"
            right={
              canEdit && (
                <button
                  disabled={!hasEdits || listing.deleted}
                  onClick={() => setDialog({ kind: "edit", changes: pendingEdit })}
                  className={buttonClass("primary")}
                >
                  Save {hasEdits ? `${Object.keys(pendingEdit).length} change${Object.keys(pendingEdit).length > 1 ? "s" : ""}` : ""}
                </button>
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {EDIT_FIELDS.map((f) => (
                <label key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{f.label}</span>
                  {f.type === "textarea" ? (
                    <textarea
                      rows={5}
                      disabled={!canEdit}
                      value={form[f.key] ?? ""}
                      onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className={inputClass}
                    />
                  ) : (
                    <input
                      type={f.type}
                      disabled={!canEdit}
                      value={form[f.key] ?? ""}
                      onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className={inputClass}
                    />
                  )}
                </label>
              ))}
            </div>
          </Card>

          <Card title="Change history">
            <AuditHistory entries={listing.history} formatDate={(d) => (mounted ? formatDateSafe(d) : "")} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Owner">
            {owner ? (
              <div className="text-xs space-y-1">
                <Link href={`/admin/users/${owner.id}`} className="font-semibold text-slate-900 dark:text-white hover:text-rose-600">
                  {owner.name || `User #${owner.id}`}
                </Link>
                <div className="font-mono text-slate-500">{owner.mobileNumber}</div>
                <div className="font-mono text-slate-500">{owner.email}</div>
                {listing.organization && <div className="text-sky-600">Org: {listing.organization.name}</div>}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No owner linked.</p>
            )}
            {hasPermission("LISTING_REASSIGN") ? (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  <UserRoundCog className="w-3.5 h-3.5 inline mr-1" /> Move to another owner
                </span>
                <input value={ownerQuery} onChange={(e) => setOwnerQuery(e.target.value)} placeholder="Search mobile, email, #id..." className={inputClass} />
                {ownerQuery.trim().length >= 3 && ownerResults.length > 0 && (
                  <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {ownerResults
                      .filter((u) => u.id !== owner?.id)
                      .map((u) => (
                        <li key={u.id}>
                          <button onClick={() => setDialog({ kind: "reassign", owner: u })} className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                            <span className="font-semibold">{u.name}</span> <span className="text-slate-400">#{u.id}</span>
                            <div className="font-mono text-[10px] text-slate-500">{u.mobileNumber || u.email}</div>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            ) : null}
          </Card>

          <Card title="Status">
            <div className="flex flex-wrap gap-2">
              {STATUS_ACTIONS.filter((a) => a.status !== listing.status).map((a) => (
                <button key={a.status} disabled={!canEdit || listing.deleted} onClick={() => setDialog({ kind: "status", status: a.status })} className={buttonClass(a.tone)}>
                  {a.label}
                </button>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              {listing.deleted ? (
                <button disabled={!hasPermission("PROPERTY_QC_SUSPEND")} onClick={() => setDialog({ kind: "restore" })} className={buttonClass("ok")}>
                  <RotateCcw className="w-3.5 h-3.5" /> Restore listing
                </button>
              ) : (
                <button disabled={!hasPermission("PROPERTY_QC_SUSPEND")} onClick={() => setDialog({ kind: "delete" })} className={buttonClass("danger")}>
                  <Trash2 className="w-3.5 h-3.5" /> Delete listing
                </button>
              )}
            </div>
          </Card>

          <Card title="Activity">
            <dl className="grid grid-cols-3 gap-2 text-center text-xs">
              {[
                ["Photos", listing.counts.photos],
                ["Leads", listing.counts.leads],
                ["Saved", listing.counts.favorites],
              ].map(([label, value]) => (
                <div key={label as string} className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-2">
                  <dt className="text-[10px] text-slate-500">{label}</dt>
                  <dd className="text-base font-bold text-slate-900 dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 text-[11px] text-slate-500 space-y-0.5">
              <div>Posted {mounted ? formatDateSafe(listing.createdAt) : ""}</div>
              <div>Updated {mounted ? formatDateSafe(listing.updatedAt) : ""}</div>
            </div>
          </Card>
        </div>
      </div>

      {dialog && (
        <ReasonDialog
          title={
            dialog.kind === "edit"
              ? "Save listing changes"
              : dialog.kind === "status"
                ? `Set status to ${dialog.status.toLowerCase()}`
                : dialog.kind === "reassign"
                  ? "Move listing to another owner"
                  : dialog.kind === "delete"
                    ? "Delete listing"
                    : "Restore listing"
          }
          description={
            dialog.kind === "edit" ? (
              <ul className="font-mono text-[11px] space-y-0.5">
                {Object.entries(dialog.changes).map(([k, v]) => (
                  <li key={k}>
                    {k}: {String(listing[k as keyof AdminListingDetail] ?? "—")} → {String(v ?? "—")}
                  </li>
                ))}
              </ul>
            ) : dialog.kind === "reassign" ? (
              <>
                From <b>{owner?.name || "—"}</b> to <b>{dialog.owner.name}</b> (#{dialog.owner.id}, {dialog.owner.mobileNumber || dialog.owner.email}). The new owner sees
                it in their dashboard and receives its leads.
              </>
            ) : dialog.kind === "delete" ? (
              "The listing leaves search and the owner's dashboard. It stays in Trash and can be restored."
            ) : undefined
          }
          confirmLabel={dialog.kind === "delete" ? "Delete" : "Confirm"}
          tone={dialog.kind === "delete" ? "danger" : "primary"}
          onConfirm={runDialog}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
