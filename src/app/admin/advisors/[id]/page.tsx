"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, UserRoundSearch } from "lucide-react";
import { useAdmin } from "@/features/admin/adminStore";
import { advisorsAdminApi, type AdminAdvisorDetail } from "@/features/admin/manageApi";
import { AdminPageHeader, AuditHistory, buttonClass, Card, ErrorBanner, errorMessage, RecordEditor, StatusPill, type FieldDef } from "@/features/admin/ui";
import { formatDateSafe, useIsMounted } from "@/features/admin/dateUtils";

const FIELDS: FieldDef[] = [
  { key: "name", label: "Name", type: "text" },
  { key: "title", label: "Title", type: "text" },
  { key: "agency", label: "Agency", type: "text" },
  { key: "experienceYears", label: "Experience (years)", type: "number" },
  { key: "phone", label: "Phone", type: "text" },
  { key: "email", label: "Email", type: "text" },
  { key: "cityName", label: "City", type: "text" },
  { key: "primaryArea", label: "Primary area", type: "text" },
  { key: "reraId", label: "RERA number", type: "text" },
  { key: "reraVerified", label: "RERA verified", type: "boolean" },
  { key: "badge", label: "Badge (e.g. Top advisor)", type: "text" },
  { key: "availableForTours", label: "Available for site visits", type: "boolean" },
  { key: "isHomepageFeatured", label: "Featured on homepage", type: "boolean" },
  { key: "featuredOrder", label: "Featured order (lower first)", type: "number" },
  { key: "bio", label: "Bio", type: "textarea" },
];

export default function AdminAdvisorDetailPage() {
  const id = Number(useParams()?.id);
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const [advisor, setAdvisor] = useState<AdminAdvisorDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    advisorsAdminApi.get(id).then(
      (a) => !cancelled && setAdvisor(a),
      (err: unknown) => !cancelled && setError(errorMessage(err, "Could not load the advisor")),
    );
    return () => { cancelled = true; };
  }, [id]);

  if (error) return <ErrorBanner message={error} />;
  if (!advisor) return <p className="text-xs text-slate-500">Loading advisor #{id}...</p>;

  return (
    <div className="space-y-6">
      <Link href="/admin/advisors" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600">
        <ArrowLeft className="w-3.5 h-3.5" /> All advisors
      </Link>
      <AdminPageHeader
        icon={UserRoundSearch}
        title={advisor.name}
        subtitle={`#${advisor.id} • ${[advisor.primaryArea, advisor.cityName].filter(Boolean).join(", ")} • rating ${advisor.rating ?? "—"} (${advisor.reviewCount ?? 0} reviews)`}
        right={
          <>
            <StatusPill status={advisor.reraVerified ? "RERA verified" : "RERA not verified"} tone={advisor.reraVerified ? "green" : "amber"} />
            <a href={`/agents/${advisor.slug}`} target="_blank" rel="noreferrer" className={buttonClass()}>
              <ExternalLink className="w-3.5 h-3.5" /> View live
            </a>
          </>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <RecordEditor
            fields={FIELDS}
            record={advisor as unknown as Record<string, unknown>}
            canEdit={hasPermission("CATALOG_EDIT")}
            onSave={async (changes, reason) => setAdvisor(await advisorsAdminApi.edit(advisor.id, { ...changes, reason }))}
          />
          <Card title="Admin history">
            <AuditHistory entries={advisor.history} formatDate={(d) => (mounted ? formatDateSafe(d) : "")} />
          </Card>
        </div>
        <Card title="Linked account">
          {advisor.owner ? (
            <div className="text-xs space-y-1">
              <Link href={`/admin/users/${advisor.owner.id}`} className="font-semibold hover:text-rose-600">{advisor.owner.name || `User #${advisor.owner.id}`}</Link>
              <div className="font-mono text-slate-500">{advisor.owner.mobileNumber}</div>
              <div className="font-mono text-slate-500">{advisor.owner.email}</div>
              <StatusPill status={advisor.owner.accountStatus} />
              <p className="pt-2 text-[11px] text-slate-500">To take this advisor down, suspend the linked account.</p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Not linked to a user account (imported profile).</p>
          )}
        </Card>
      </div>
    </div>
  );
}
