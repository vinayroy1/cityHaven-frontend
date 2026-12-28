"use client";

/**
 * Localities people typed by hand on a listing form because our list doesn't have them. Their listings are already
 * posted with the typed name; approving adds the locality to the list, so the next person can pick it.
 */
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Loader2, MapPin, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminApi, type AdminLocalityRequest } from "@/features/admin/api";
import { useAdmin } from "@/features/admin/adminStore";
import { DISPLAY_LOCALE } from "@/lib/locale";
import { looksLike } from "@/lib/useLocalityTracker";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "PENDING", label: "Waiting" },
  { id: "APPROVED", label: "Added" },
  { id: "REJECTED", label: "Rejected" },
] as const;

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString(DISPLAY_LOCALE, { dateStyle: "medium", timeStyle: "short" }) : "—");
const messageOf = (e: unknown, fallback: string) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : fallback);

type Page = { items: AdminLocalityRequest[]; total: number; pageSize: number; counts: Record<string, number> };

export default function AdminLocalityRequestsPage() {
  const { hasPermission, refreshBadgeCounts } = useAdmin();
  const [status, setStatus] = useState<string>("PENDING");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let alive = true;
    adminApi
      .listLocalityRequests({ status, q, page })
      .then((res) => alive && setData(res))
      .catch((e) => alive && toast.error(messageOf(e, "Couldn't load the requests")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [status, q, page, tick]);

  const items = data?.items ?? [];
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const show = (change: () => void) => {
    setLoading(true);
    change();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Locality requests</h1>
          <p className="text-sm text-slate-500">Names people typed because our list didn&apos;t have them. Their listings aren&apos;t waiting on this.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={reload}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={status === t.id}
            onClick={() => t.id !== status && show(() => { setStatus(t.id); setPage(1); setData(null); })}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm",
              status === t.id ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900" : "border-slate-300 dark:border-slate-700",
            )}
          >
            {t.label} {data && <span className="opacity-70">{data.counts[t.id] ?? 0}</span>}
          </button>
        ))}
        <form
          className="flex w-full gap-2 sm:ml-auto sm:w-72"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim() !== q) show(() => { setQ(text.trim()); setPage(1); });
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Locality or city" aria-label="Search requests" />
          <Button type="submit" variant="outline" aria-label="Search">
            <Search className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {loading && !items.length ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : !items.length ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
          {status === "PENDING" && !q ? "No new localities to check." : "Nothing here."}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((r) =>
            r.status === "PENDING" ? (
              <PendingRequest
                key={r.id}
                request={r}
                canEdit={hasPermission("CATALOG_EDIT")}
                onDone={() => {
                  reload();
                  refreshBadgeCounts();
                }}
              />
            ) : (
              <li key={r.id} className="rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {r.locality?.name ?? r.name} <span className="font-normal text-slate-500">· {r.cityName}</span>
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {r.status === "APPROVED" ? "Added" : "Rejected"} {fmt(r.reviewedAt)}
                  {r.locality && r.locality.name !== r.name ? ` · typed as "${r.name}"` : ""}
                  {r.reviewNotes ? ` · ${r.reviewNotes}` : ""}
                </p>
              </li>
            ),
          )}
        </ul>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm text-slate-500">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => show(() => setPage(page - 1))}>Previous</Button>
          Page {page} of {pages}
          <Button type="button" variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => show(() => setPage(page + 1))}>Next</Button>
        </div>
      )}
    </div>
  );
}

function PendingRequest({ request: r, canEdit, onDone }: { request: AdminLocalityRequest; canEdit: boolean; onDone: () => void }) {
  const [name, setName] = useState(r.name);
  const [cityId, setCityId] = useState(r.cities[0] ? String(r.cities[0].id) : "");
  const [pincode, setPincode] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [busy, setBusy] = useState<"APPROVE" | "REJECT" | "FIND" | null>(null);
  const city = r.cities.find((c) => String(c.id) === cityId);
  const place = [name.trim(), city?.name ?? r.cityName, city?.state ?? r.stateName].filter(Boolean).join(", ");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat && lng ? `${lat},${lng}` : place)}`;

  const findOnMap = async () => {
    setBusy("FIND");
    try {
      const res = await fetch(`/api/google/nearby-landmarks?address=${encodeURIComponent(place)}&country=${r.countryCode.toLowerCase()}`);
      const found = (await res.json()) as { coordinates?: { lat?: number; lng?: number }; pincode?: string };
      if (found.coordinates?.lat == null || found.coordinates.lng == null) {
        toast.error("Not found on the map. Check the spelling, or fill these in by hand.");
        return;
      }
      setLat(String(found.coordinates.lat));
      setLng(String(found.coordinates.lng));
      if (found.pincode) setPincode(found.pincode);
      toast.success("Filled in. Open the map to check it's the right place.");
    } catch {
      toast.error("The map lookup didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const decide = async (decision: "APPROVE" | "REJECT") => {
    const num = (v: string) => (v.trim() ? Number(v) : null);
    if (decision === "APPROVE" && [num(lat), num(lng)].some(Number.isNaN)) return toast.error("Latitude and longitude must be numbers");
    setBusy(decision);
    try {
      const res = await adminApi.reviewLocalityRequest(
        r.id,
        decision === "REJECT"
          ? { decision }
          : { decision, name: name.trim(), cityId: city?.id, pincode: pincode.trim() || null, latitude: num(lat), longitude: num(lng) },
      );
      toast.success(decision === "REJECT" ? "Rejected" : res.existed ? `${name.trim()} was already in our localities. Request closed.` : `${name.trim()} added. People can pick it now.`);
      onDone();
    } catch (e) {
      toast.error(messageOf(e, "Couldn't save the decision"));
      setBusy(null);
    }
  };

  // The search always returns something; only real look-alikes are worth a warning.
  const similar = r.similar.filter((s) => looksLike(r.name, s));
  const label = "mb-1 block text-xs font-medium text-slate-500";
  return (
    <li className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="break-words text-base font-bold text-slate-900 dark:text-white">{r.name}</h2>
          <p className="text-sm text-slate-500">
            {[r.cityName, r.stateName].filter(Boolean).join(", ")} · typed {r.timesAsked === 1 ? "once" : `${r.timesAsked} times`} · last {fmt(r.lastAskedAt)}
          </p>
          {r.lastPath && <p className="break-all text-xs text-slate-400">From {r.lastPath}</p>}
        </div>
        <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400">
          Open in Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>

      {similar.length > 0 && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Similar names we already have: <b>{similar.join(", ")}</b>. If it&apos;s one of these spelled differently, reject it.
        </p>
      )}
      {!r.cities.length && <p className="text-sm font-medium text-rose-600">We don&apos;t have this city yet, so it can&apos;t be added.</p>}

      {canEdit && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="lg:col-span-1">
              <span className={label}>Name to show</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div>
              <span className={label}>City</span>
              <Select value={cityId} onValueChange={setCityId} disabled={!r.cities.length}>
                <SelectTrigger className="w-full" aria-label="City">
                  <SelectValue placeholder="Choose city" />
                </SelectTrigger>
                <SelectContent>
                  {r.cities.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {[c.name, c.state].filter(Boolean).join(", ")} ({c.localities.toLocaleString(DISPLAY_LOCALE)} localities)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label>
              <span className={label}>Pincode</span>
              <Input value={pincode} onChange={(e) => setPincode(e.target.value)} />
            </label>
            <label>
              <span className={label}>Latitude</span>
              <Input value={lat} inputMode="decimal" onChange={(e) => setLat(e.target.value)} />
            </label>
            <label>
              <span className={label}>Longitude</span>
              <Input value={lng} inputMode="decimal" onChange={(e) => setLng(e.target.value)} />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!!busy || !city || name.trim().length < 2} onClick={() => decide("APPROVE")} className="bg-emerald-600 text-white hover:bg-emerald-700">
              {busy === "APPROVE" && <Loader2 className="h-4 w-4 animate-spin" />} Add to localities
            </Button>
            <Button type="button" variant="outline" disabled={!!busy} onClick={findOnMap}>
              {busy === "FIND" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />} Fill pincode and map point
            </Button>
            <Button type="button" variant="outline" disabled={!!busy} onClick={() => decide("REJECT")} className="border-red-300 text-red-600 hover:text-red-700 sm:ml-auto">
              {busy === "REJECT" && <Loader2 className="h-4 w-4 animate-spin" />} Reject
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
