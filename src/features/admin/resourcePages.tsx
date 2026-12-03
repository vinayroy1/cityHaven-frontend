"use client";

/**
 * Generic admin list + record pages for resources served by the backend's adminResource()
 * (GET /admin/<path>, GET /admin/<path>/:id, PATCH /admin/<path>/:id).
 */
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { APP_CONFIG } from "@/constants/app-config";
import { apiClient } from "@/lib/services/api/client";
import { useAdmin } from "./adminStore";
import { toQuery, type AuditEntry, type Page } from "./manageApi";
import {
  AdminPageHeader,
  AuditHistory,
  buttonClass,
  Card,
  CountPill,
  ErrorBanner,
  errorMessage,
  Pager,
  RecordEditor,
  SearchBox,
  StatusPill,
  tableHeadClass,
  useServerList,
  type FieldDef,
} from "./ui";
import { formatDateSafe, useIsMounted } from "./dateUtils";
import { PhotosLink, type PhotoKind } from "@/features/admin/PhotoManager";

type Row = Record<string, unknown> & { id: number };
type Owner = { id: number; name: string | null; mobileNumber: string | null; email: string | null; accountStatus?: string } | null | undefined;

export type ResourceConfig = {
  path: string;
  /** Admin photo editor kind, when the record has photos. */
  photoKind?: PhotoKind;
  title: string;
  singular: string;
  icon: React.ComponentType<{ className?: string }>;
  subtitle: string;
  statuses?: string[];
  columns: { label: string; render: (row: Row) => React.ReactNode }[];
  rowTitle: (row: Row) => string;
  rowSubtitle?: (row: Row) => string;
  owner?: (row: Row) => Owner;
  publicUrl?: (row: Row) => string | null;
  fields: FieldDef[];
  /** Permission needed to edit (see adminStore permissions). */
  editPermission: Parameters<ReturnType<typeof useAdmin>["hasPermission"]>[0];
  /** Extra read-only facts on the record page. */
  facts?: (row: Row) => [string, React.ReactNode][];
};

const BASE = `${APP_CONFIG.API.BASE_URL}/v1/admin`;
const unwrap = <T,>(r: unknown) => ((r as { data?: T })?.data ?? r) as T;

export function resourceApi(path: string) {
  return {
    list: async (p: object) => unwrap<Page<Row>>(await apiClient.get(`${BASE}/${path}${toQuery(p)}`)),
    get: async (id: number) => unwrap<Row & { history: AuditEntry[] }>(await apiClient.get(`${BASE}/${path}/${id}`)),
    edit: async (id: number, body: Record<string, unknown>) => unwrap<Row & { history: AuditEntry[] }>(await apiClient.patch(`${BASE}/${path}/${id}`, body)),
  };
}

const PAGE_SIZE = 25;

export function ResourceListPage({ config }: { config: ResourceConfig }) {
  const [api] = useState(() => resourceApi(config.path));
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useServerList({ q, status, page, pageSize: PAGE_SIZE }, api.list);
  const Icon = config.icon;

  return (
    <div className="space-y-6">
      <AdminPageHeader icon={Icon} title={config.title} subtitle={config.subtitle} right={<CountPill label="Matching" value={data?.total ?? 0} />} />
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBox placeholder={`Search ${config.title.toLowerCase()} by #id or name...`} onSearch={(v) => { setQ(v); setPage(1); }} />
        {config.statuses && (
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="sm:w-44 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All (except archived)</SelectItem>
              {config.statuses.map((s) => (
                <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      {error && <ErrorBanner message={error} onRetry={reload} />}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-3 px-4">{config.singular}</th>
                {config.columns.map((c) => <th key={c.label} className="py-3 px-4">{c.label}</th>)}
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300 ${loading ? "opacity-60" : ""}`}>
              {!data?.items.length ? (
                <tr><td colSpan={config.columns.length + 1} className="py-12 text-center text-slate-400">{loading ? "Loading..." : "Nothing matches."}</td></tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-850/60">
                    <td className="py-3 px-4 max-w-xs">
                      <Link href={`/admin/${config.path}/${row.id}`} className="font-semibold text-slate-900 dark:text-white hover:text-rose-600 line-clamp-1">
                        {config.rowTitle(row)}
                      </Link>
                      <div className="text-[10px] font-mono text-slate-400">#{row.id}{config.rowSubtitle ? ` • ${config.rowSubtitle(row)}` : ""}</div>
                    </td>
                    {config.columns.map((c) => <td key={c.label} className="py-3 px-4">{c.render(row)}</td>)}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} loading={loading} onPage={setPage} />
      </div>
    </div>
  );
}

export function ResourceDetailPage({ config }: { config: ResourceConfig }) {
  const id = Number(useParams()?.id);
  const mounted = useIsMounted();
  const { hasPermission } = useAdmin();
  const [api] = useState(() => resourceApi(config.path));
  const [record, setRecord] = useState<(Row & { history: AuditEntry[] }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api.get(id).then(
      (r) => !cancelled && setRecord(r),
      (err: unknown) => !cancelled && setError(errorMessage(err, "Could not load")),
    );
    return () => { cancelled = true; };
  }, [api, id]);

  if (error) return <ErrorBanner message={error} />;
  if (!record) return <p className="text-xs text-slate-500">Loading #{id}...</p>;

  const owner = config.owner?.(record);
  const publicUrl = config.publicUrl?.(record);
  const status = typeof record.status === "string" ? record.status : null;

  return (
    <div className="space-y-6">
      <Link href={`/admin/${config.path}`} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600">
        <ArrowLeft className="w-3.5 h-3.5" /> All {config.title.toLowerCase()}
      </Link>
      <AdminPageHeader
        icon={config.icon}
        title={config.rowTitle(record)}
        subtitle={`#${record.id}${config.rowSubtitle ? ` • ${config.rowSubtitle(record)}` : ""}`}
        right={
          <>
            {status && <StatusPill status={status} />}
            {config.photoKind && <PhotosLink kind={config.photoKind} id={Number(record.id)} label="Edit photos" />}
            {publicUrl && status !== "ARCHIVED" && (
              <a href={publicUrl} target="_blank" rel="noreferrer" className={buttonClass()}>
                <ExternalLink className="w-3.5 h-3.5" /> View live
              </a>
            )}
          </>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <RecordEditor
            fields={config.fields}
            record={record}
            canEdit={hasPermission(config.editPermission)}
            onSave={async (changes, reason) => setRecord(await api.edit(record.id, { ...changes, reason }))}
          />
          <Card title="Admin history">
            <AuditHistory entries={record.history} formatDate={(d) => (mounted ? formatDateSafe(d) : "")} />
          </Card>
        </div>
        <div className="space-y-6">
          {config.owner && (
            <Card title="Owner">
              {owner ? (
                <div className="text-xs space-y-1">
                  <Link href={`/admin/users/${owner.id}`} className="font-semibold hover:text-rose-600">{owner.name || `User #${owner.id}`}</Link>
                  <div className="font-mono text-slate-500">{owner.mobileNumber}</div>
                  <div className="font-mono text-slate-500">{owner.email}</div>
                  {owner.accountStatus && <StatusPill status={owner.accountStatus} />}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No owner linked.</p>
              )}
            </Card>
          )}
          {config.facts && (
            <Card title="Facts">
              <dl className="text-xs space-y-1.5">
                {config.facts(record).map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="font-medium text-right">{value ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
          {status && (
            <p className="text-[11px] text-slate-500 px-1">
              To take this down, set status to Paused (hidden, can come back) or Archived (removed from the site).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
