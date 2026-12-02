"use client";

import React, { useState } from "react";
import { Activity, Play, RefreshCw } from "lucide-react";
import { useAdmin } from "@/features/admin/adminStore";
import { systemApi } from "@/features/admin/manageApi";
import { AdminPageHeader, buttonClass, Card, ErrorBanner, errorMessage, StatusPill, useServerList } from "@/features/admin/ui";
import { formatDateSafe, formatTimeSafe, useIsMounted } from "@/features/admin/dateUtils";

const CRON_TEXT: Record<string, string> = {
  "*/10 * * * *": "every 10 minutes",
  "0 * * * *": "hourly",
  "5 * * * *": "hourly at :05",
  "0 6 * * *": "daily 06:00",
  "30 8 * * *": "daily 08:30",
  "15 0 * * *": "daily 00:15",
};

function uptime(seconds: number) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

export default function AdminSystemPage() {
  const mounted = useIsMounted();
  const when = (iso?: string) => (iso && mounted ? `${formatDateSafe(iso)} ${formatTimeSafe(iso)}` : "—");
  const { hasPermission } = useAdmin();
  const canRun = hasPermission("STAFF_MANAGE");
  const { data, error, reload } = useServerList(0, () => systemApi.status());
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(errorMessage(err, "Action failed"));
    } finally {
      setBusy(null);
      reload();
    }
  };

  const svc = data?.services;
  const searchGap = svc?.search.indexedListings != null ? svc.search.dbListings - svc.search.indexedListings : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Activity}
        title="System"
        subtitle="Health of the database, cache and search, and the background jobs. Job history resets when the server restarts."
        right={<button onClick={reload} className={buttonClass()}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>}
      />
      {(error || actionError) && <ErrorBanner message={(error || actionError)!} />}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {svc &&
          ([
            ["Database", svc.database],
            ["Cache (Redis)", svc.redis],
            ["Search (OpenSearch)", svc.search],
          ] as const).map(([name, s]) => (
            <Card key={name}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">{name}</span>
                <StatusPill status={s.ok ? "Healthy" : "Down"} tone={s.ok ? "green" : "red"} />
              </div>
              <div className="mt-2 text-[11px] text-slate-500">{s.ok ? `${s.ms} ms` : s.error}</div>
            </Card>
          ))}
      </div>

      {svc && (
        <Card
          title="Search index"
          right={
            canRun && (
              <button disabled={busy === "reindex" || Boolean(data?.reindex && !data.reindex.finishedAt)} onClick={() => void act("reindex", systemApi.reindex)} className={buttonClass("primary")}>
                <RefreshCw className="w-3.5 h-3.5" /> Rebuild index
              </button>
            )
          }
        >
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <div>
              Listings in database: <b>{svc.search.dbListings}</b> ({svc.search.activeListings} live) • in search index: <b>{svc.search.indexedListings ?? "—"}</b>
              {searchGap != null && searchGap !== 0 && <span className="text-amber-600"> ({Math.abs(searchGap)} {searchGap > 0 ? "missing from" : "extra in"} search)</span>}
            </div>
            {data?.reindex && (
              <div className="text-slate-500">
                Last rebuild started {when(data.reindex.startedAt)}
                {data.reindex.finishedAt
                  ? data.reindex.error
                    ? ` — failed: ${data.reindex.error}`
                    : ` — done: ${data.reindex.result?.totalIndexed ?? 0} indexed, ${data.reindex.result?.totalFailed ?? 0} failed`
                  : " — running…"}
              </div>
            )}
          </div>
        </Card>
      )}

      <Card title="Background jobs">
        <table className="w-full text-xs">
          <thead className="text-slate-500 text-[11px] font-mono">
            <tr>
              <th className="text-left py-2">Job</th>
              <th className="text-left py-2">Runs</th>
              <th className="text-left py-2">Last run</th>
              <th className="text-left py-2">Result</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data?.jobs.map((j) => (
              <tr key={j.key}>
                <td className="py-2.5 pr-3 font-medium">{j.label}</td>
                <td className="py-2.5 pr-3 text-slate-500">{CRON_TEXT[j.schedule] ?? j.schedule}</td>
                <td className="py-2.5 pr-3 text-slate-500 font-mono text-[11px]">
                  {j.lastRun ? `${when(j.lastRun.startedAt)} (${j.lastRun.trigger})` : "not since restart"}
                </td>
                <td className="py-2.5 pr-3">
                  {j.running ? (
                    <StatusPill status="Running" tone="blue" />
                  ) : j.lastRun ? (
                    <span title={j.lastRun.error}>
                      <StatusPill status={j.lastRun.ok ? "OK" : "Failed"} tone={j.lastRun.ok ? "green" : "red"} />
                      <span className="ml-1 text-[10px] text-slate-400">{j.lastRun.durationMs != null ? `${j.lastRun.durationMs} ms` : ""}</span>
                      {j.lastRun.error && <div className="text-[10px] text-rose-600 max-w-xs truncate">{j.lastRun.error}</div>}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2.5 text-right">
                  {canRun && (
                    <button disabled={j.running || busy === j.key} onClick={() => void act(j.key, () => systemApi.runJob(j.key))} className={buttonClass()}>
                      <Play className="w-3.5 h-3.5" /> Run now
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {data && (
        <p className="text-[11px] text-slate-500">
          Server up {uptime(data.process.uptimeSeconds)} • Node {data.process.node} • {data.process.memoryMb} MB memory • {data.process.env}
        </p>
      )}
    </div>
  );
}
