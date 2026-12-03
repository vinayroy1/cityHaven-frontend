"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Images, RotateCcw, Star, Trash2, Undo2 } from "lucide-react";
import { APP_CONFIG } from "@/constants/app-config";
import { apiClient } from "@/lib/services/api/client";
import { useAdmin } from "./adminStore";
import { buttonClass, Card, ErrorBanner, ReasonDialog, errorMessage } from "./ui";

/**
 * Admin photo moderation for any listing kind: remove unwanted photos (a phone number on the image, a
 * watermark, an unrelated picture) and change their order. Only photos already on the listing can be kept,
 * so nothing new is ever attached here. Each save asks for a reason and goes to the audit log.
 */

export type PhotoKind =
  | "property" | "project" | "flatmate" | "stay" | "stay-room"
  | "interior" | "interior-project" | "interior-package" | "interior-branch"
  | "architect" | "architect-project" | "construction" | "construction-project" | "pandit";

type Field = { key: string; label: string; shape: "list" | "single"; required: boolean; value: string[] | string | null };
type MediaRecord = {
  kind: PhotoKind;
  kindLabel: string;
  id: number;
  title: string;
  publicPath: string | null;
  fields: Field[];
  children: { kind: PhotoKind; kindLabel: string; id: number; title: string }[];
};

const BASE = `${APP_CONFIG.API.BASE_URL}/v1/admin/media`;
const unwrap = <T,>(r: { data?: T } | T) => ((r as { data?: T })?.data ?? r) as T;
export const photosApi = {
  get: async (kind: PhotoKind, id: number) => unwrap<MediaRecord>(await apiClient.get(`${BASE}/${kind}/${id}`)),
  save: async (kind: PhotoKind, id: number, fields: Record<string, string[] | string | null>, reason: string) =>
    unwrap<MediaRecord>(await apiClient.put(`${BASE}/${kind}/${id}`, { fields, reason })),
};

export const photosHref = (kind: PhotoKind, id: number) => `/admin/photos/${kind}/${id}`;

/** Small link for list rows and record pages. */
export function PhotosLink({ kind, id, label = "Photos" }: { kind: PhotoKind; id: number; label?: string }) {
  return (
    <Link href={photosHref(kind, id)} className={buttonClass()}>
      <Images className="w-3.5 h-3.5" /> {label}
    </Link>
  );
}

const same = (a: Field["value"], b: Field["value"]) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function PhotoManager({ kind, id }: { kind: PhotoKind; id: number }) {
  const { hasPermission } = useAdmin();
  const canEdit = hasPermission("PROPERTY_QC_REVIEW");
  const [record, setRecord] = useState<MediaRecord | null>(null);
  const [draft, setDraft] = useState<Record<string, Field["value"]>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);

  const load = useCallback(() => {
    photosApi.get(kind, id).then(
      (r) => {
        setError(null);
        setRecord(r);
        setDraft(Object.fromEntries(r.fields.map((f) => [f.key, f.value])));
      },
      (err: unknown) => setError(errorMessage(err, "Could not load photos")),
    );
  }, [kind, id]);
  useEffect(load, [load]);

  if (error && !record) return <ErrorBanner message={error} onRetry={load} />;
  if (!record) return <p className="text-xs text-slate-500">Loading photos…</p>;

  const changed = record.fields.filter((f) => !same(f.value, draft[f.key]));
  const removedCount = record.fields.reduce((n, f) => {
    const was = Array.isArray(f.value) ? f.value : f.value ? [f.value] : [];
    const now = draft[f.key];
    const nowArr = Array.isArray(now) ? now : now ? [now] : [];
    return n + was.filter((u) => !nowArr.includes(u)).length;
  }, 0);
  // Every photo on the listing, for picking a replacement cover/logo.
  const allPhotos = [...new Set(record.fields.flatMap((f) => (Array.isArray(f.value) ? f.value : f.value ? [f.value] : [])))];

  const setList = (key: string, next: string[]) => setDraft((d) => ({ ...d, [key]: next }));
  const move = (key: string, i: number, to: number) => {
    const list = [...((draft[key] as string[]) ?? [])];
    if (to < 0 || to >= list.length) return;
    const [x] = list.splice(i, 1);
    list.splice(to, 0, x);
    setList(key, list);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-600">{record.kindLabel} #{record.id}</p>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">{record.title}</h1>
          <p className="text-xs text-slate-500">Remove unwanted photos (phone numbers, watermarks, unrelated pictures) and set their order. The first photo is the one shown on cards.</p>
        </div>
        <div className="flex gap-2">
          {record.publicPath && (
            <a href={record.publicPath} target="_blank" rel="noreferrer" className={buttonClass()}>View live</a>
          )}
          {changed.length > 0 && (
            <button type="button" className={buttonClass()} onClick={() => setDraft(Object.fromEntries(record.fields.map((f) => [f.key, f.value])))}>
              <RotateCcw className="w-3.5 h-3.5" /> Undo all
            </button>
          )}
          {canEdit && (
            <button type="button" disabled={!changed.length} className={`${buttonClass("primary")} disabled:opacity-40`} onClick={() => setConfirm(true)}>
              Save changes
            </button>
          )}
        </div>
      </div>
      {!canEdit && <p className="text-xs text-amber-600">You can view these photos but your role cannot change them.</p>}
      {error && <ErrorBanner message={error} />}

      {record.fields.map((f) => {
        const value = draft[f.key];
        if (f.shape === "single") {
          const original = f.value as string | null;
          return (
            <Card key={f.key} title={f.label}>
              <div className="flex flex-wrap items-start gap-4 p-5 pt-3">
                {value ? (
                  <Thumb url={value as string} onZoom={setZoom} />
                ) : (
                  <div className="flex h-28 w-40 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400">None</div>
                )}
                {canEdit && (
                  <div className="space-y-2 text-xs">
                    {value && !f.required && (
                      <button type="button" className={buttonClass("danger")} onClick={() => setDraft((d) => ({ ...d, [f.key]: null }))}>
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                    {!same(original, value) && (
                      <button type="button" className={buttonClass()} onClick={() => setDraft((d) => ({ ...d, [f.key]: original }))}>
                        <Undo2 className="w-3.5 h-3.5" /> Undo
                      </button>
                    )}
                    {allPhotos.filter((u) => u !== value).length > 0 && (
                      <p className="text-slate-500">{f.required ? "Required. " : ""}To replace it, use “Make {f.label.toLowerCase()}” on a photo below.</p>
                    )}
                  </div>
                )}
              </div>
            </Card>
          );
        }

        const list = (value as string[]) ?? [];
        const removed = ((f.value as string[]) ?? []).filter((u) => !list.includes(u));
        const singles = record.fields.filter((x) => x.shape === "single");
        return (
          <Card key={f.key} title={`${f.label} (${list.length})`}>
            <div className="p-5 pt-3 space-y-4">
              {!list.length && <p className="text-xs text-slate-500">No photos.</p>}
              <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {list.map((url, i) => (
                  <li key={url} className="rounded-xl border border-slate-200 p-2 dark:border-slate-800">
                    <div className="relative">
                      <Thumb url={url} onZoom={setZoom} />
                      <span className="absolute left-1.5 top-1.5 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {i === 0 ? "1 · cover" : i + 1}
                      </span>
                    </div>
                    {canEdit && (
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <IconBtn title="Move first" onClick={() => move(f.key, i, 0)} disabled={i === 0}><ArrowUp className="h-3.5 w-3.5" /></IconBtn>
                        <IconBtn title="Move earlier" onClick={() => move(f.key, i, i - 1)} disabled={i === 0}><ArrowLeft className="h-3.5 w-3.5" /></IconBtn>
                        <IconBtn title="Move later" onClick={() => move(f.key, i, i + 1)} disabled={i === list.length - 1}><ArrowRight className="h-3.5 w-3.5" /></IconBtn>
                        <IconBtn title="Move last" onClick={() => move(f.key, i, list.length - 1)} disabled={i === list.length - 1}><ArrowDown className="h-3.5 w-3.5" /></IconBtn>
                        <IconBtn title="Remove" tone="danger" onClick={() => setList(f.key, list.filter((u) => u !== url))}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                        {singles.map((s) => (
                          <IconBtn key={s.key} title={`Make ${s.label.toLowerCase()}`} onClick={() => setDraft((d) => ({ ...d, [s.key]: url }))} disabled={draft[s.key] === url}>
                            <Star className="h-3.5 w-3.5" />
                          </IconBtn>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
              {removed.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-rose-600">Will be removed on save ({removed.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {removed.map((url) => (
                      <div key={url} className="w-28 opacity-60">
                        <Thumb url={url} onZoom={setZoom} small />
                        <button type="button" className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-rose-600" onClick={() => setList(f.key, [...list, url])}>
                          <Undo2 className="h-3 w-3" /> Keep
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>
        );
      })}

      {record.children.length > 0 && (
        <Card title="Related photos">
          <ul className="p-5 pt-3 space-y-1.5 text-xs">
            {record.children.map((c) => (
              <li key={`${c.kind}-${c.id}`}>
                <Link href={photosHref(c.kind, c.id)} className="font-semibold hover:text-rose-600">
                  {c.kindLabel}: {c.title}
                </Link>
                <span className="text-slate-400"> #{c.id}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {confirm && (
        <ReasonDialog
          title="Save photo changes"
          description={
            <>
              {removedCount > 0 ? <b className="text-rose-600">{removedCount} photo{removedCount > 1 ? "s" : ""} will be removed. </b> : null}
              Changes to {changed.map((f) => f.label.toLowerCase()).join(", ")} go live right away.
            </>
          }
          confirmLabel="Save"
          onClose={() => setConfirm(false)}
          onConfirm={async (reason) => {
            const fields = Object.fromEntries(changed.map((f) => [f.key, draft[f.key] ?? null]));
            const r = await photosApi.save(kind, id, fields, reason);
            setRecord(r);
            setDraft(Object.fromEntries(r.fields.map((x) => [x.key, x.value])));
          }}
        />
      )}

      {zoom && (
        <button type="button" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4" onClick={() => setZoom(null)} aria-label="Close">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
        </button>
      )}
    </div>
  );
}

function Thumb({ url, onZoom, small }: { url: string; onZoom: (u: string) => void; small?: boolean }) {
  return (
    <button type="button" onClick={() => onZoom(url)} className={`block overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800 ${small ? "h-20 w-28" : "aspect-[4/3] w-full min-w-40"}`} title="Open full size">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
    </button>
  );
}

function IconBtn({ children, title, onClick, disabled, tone }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean; tone?: "danger" }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-7 w-7 items-center justify-center rounded-lg border disabled:opacity-30 ${tone === "danger" ? "border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900" : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"}`}
    >
      {children}
    </button>
  );
}
