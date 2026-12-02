"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Star, UserRoundSearch } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { advisorsAdminApi } from "@/features/admin/manageApi";
import { AdminPageHeader, CountPill, ErrorBanner, Pager, SearchBox, StatusPill, tableHeadClass, useServerList } from "@/features/admin/ui";

const PAGE_SIZE = 25;
type Filter = "ALL" | "verified" | "unverified" | "featured";

export default function AdminAdvisorsPage() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [page, setPage] = useState(1);
  const params = {
    q,
    rera: filter === "verified" || filter === "unverified" ? filter : undefined,
    featured: filter === "featured" ? "yes" : undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const { data, loading, error, reload } = useServerList(params, advisorsAdminApi.list);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={UserRoundSearch}
        title="Advisors"
        subtitle="Search advisors by name, #id, phone, email, agency or RERA number. Open one to fix details, verify RERA or feature it on the homepage."
        right={<CountPill label="Matching" value={data?.total ?? 0} />}
      />
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBox placeholder="Search advisors..." onSearch={(v) => { setQ(v); setPage(1); }} />
        <Select value={filter} onValueChange={(v) => { setFilter(v as Filter); setPage(1); }}>
          <SelectTrigger className="sm:w-48 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All advisors</SelectItem>
            <SelectItem value="verified">RERA verified</SelectItem>
            <SelectItem value="unverified">RERA not verified</SelectItem>
            <SelectItem value="featured">Featured on homepage</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {error && <ErrorBanner message={error} onRetry={reload} />}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-3 px-4">Advisor</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">City</th>
                <th className="py-3 px-4">RERA</th>
                <th className="py-3 px-4">Homepage</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/60 ${loading ? "opacity-60" : ""}`}>
              {!data?.items.length ? (
                <tr><td colSpan={5} className="py-12 text-center text-slate-400">{loading ? "Loading advisors..." : "No advisors match."}</td></tr>
              ) : (
                data.items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-850/60">
                    <td className="py-3 px-4">
                      <Link href={`/admin/advisors/${a.id}`} className="font-semibold text-slate-900 dark:text-white hover:text-rose-600">{a.name}</Link>
                      <div className="text-[10px] font-mono text-slate-400">#{a.id} • {a.agency || "Independent"}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      <div>{a.phone || "—"}</div>
                      <div className="text-slate-400">{a.email}</div>
                    </td>
                    <td className="py-3 px-4">{[a.primaryArea, a.cityName].filter(Boolean).join(", ") || "—"}</td>
                    <td className="py-3 px-4">
                      {a.reraVerified ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600"><BadgeCheck className="w-3.5 h-3.5" /> {a.reraId || "verified"}</span>
                      ) : (
                        <StatusPill status="Not verified" tone="amber" />
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {a.isHomepageFeatured ? <span className="inline-flex items-center gap-1 text-amber-600"><Star className="w-3.5 h-3.5" /> #{a.featuredOrder}</span> : "—"}
                    </td>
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
