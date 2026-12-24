"use client";

/**
 * Shared building blocks for admin list and record pages: header, debounced search, paging, reason dialog,
 * status pill and a server-list hook. New admin screens compose these instead of re-styling each page.
 */
import React, { useEffect, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DISPLAY_LOCALE } from "@/lib/locale";

export function errorMessage(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { message?: string } }; data?: { message?: string }; message?: string } | null;
  return e?.response?.data?.message || e?.data?.message || e?.message || fallback;
}

export function AdminPageHeader({
  icon: Icon,
  title,
  subtitle,
  right,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Icon className="w-6 h-6 text-rose-500" />
          {title}
        </h1>
        {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export function CountPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 font-mono shadow-sm">
      {label}: <span className="text-rose-600 dark:text-rose-400 font-bold">{value.toLocaleString(DISPLAY_LOCALE)}</span>
    </div>
  );
}

/** Text input that reports its value after a pause in typing. */
export function SearchBox({ placeholder, onSearch, delay = 350 }: { placeholder: string; onSearch: (q: string) => void; delay?: number }) {
  const [value, setValue] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => onSearch(value.trim()), delay);
    return () => clearTimeout(timer);
    // onSearch is expected to be a stable setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delay]);
  return (
    <div className="relative flex-1">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-rose-500 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition shadow-sm"
      />
    </div>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  loading,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  loading?: boolean;
  onPage: (page: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
      <span>
        {first.toLocaleString(DISPLAY_LOCALE)}–{last.toLocaleString(DISPLAY_LOCALE)} of {total.toLocaleString(DISPLAY_LOCALE)}
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPage(Math.max(1, page - 1))}
          disabled={page <= 1 || loading}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-mono">
          {page} / {pageCount}
        </span>
        <button
          onClick={() => onPage(Math.min(pageCount, page + 1))}
          disabled={page >= pageCount || loading}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          aria-label="Next page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

const PILL_TONES: Record<string, string> = {
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/20",
  red: "bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/20",
  blue: "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/20",
  gray: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20",
};

const STATUS_TONE: Record<string, keyof typeof PILL_TONES> = {
  ACTIVE: "green",
  APPROVED: "green",
  VERIFIED: "green",
  PUBLISHED: "green",
  RESOLVED: "green",
  PENDING: "amber",
  PENDING_REVIEW: "amber",
  SUSPENDED: "amber",
  DRAFT: "gray",
  INACTIVE: "gray",
  ARCHIVED: "gray",
  NOT_REQUIRED: "gray",
  SOLD: "blue",
  RENTED: "blue",
  REJECTED: "red",
  BLOCKED: "red",
  DELETED: "red",
};

export function StatusPill({ status, tone }: { status: string; tone?: keyof typeof PILL_TONES }) {
  const t = tone ?? STATUS_TONE[status] ?? "gray";
  const label = status.replace(/_/g, " ").toLowerCase();
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${PILL_TONES[t]}`}>
      {label}
    </span>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
      <span className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4" /> {message}
      </span>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline">
          Retry
        </button>
      )}
    </div>
  );
}

export function Card({ title, children, right }: { title?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
      {title && (
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
          {right}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}

export const inputClass =
  "w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 focus:border-rose-500 rounded-xl text-xs text-slate-900 dark:text-white outline-none";

export const tableHeadClass =
  "bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono text-[11px]";

export function buttonClass(tone: "primary" | "danger" | "warn" | "ok" | "plain" = "plain") {
  const tones = {
    primary: "bg-rose-600 hover:bg-rose-500 text-white border-rose-600",
    danger: "bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-700/50",
    warn: "bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700/50",
    ok: "bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/50",
    plain: "bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700",
  };
  return `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${tones[tone]}`;
}

/** Confirmation dialog that asks for an audited reason (and optional extra fields) before an admin action. */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  tone = "primary",
  requireReason = true,
  children,
  onConfirm,
  onClose,
}: {
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  tone?: "primary" | "danger" | "warn" | "ok";
  requireReason?: boolean;
  children?: React.ReactNode;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (requireReason && reason.trim().length < 3) {
      setError("Give a reason (at least 3 characters). It is saved in the audit log.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Action failed"));
    } finally {
      setSaving(false);
    }
  };

  const confirmTone = { primary: "bg-rose-600 hover:bg-rose-500", danger: "bg-rose-600 hover:bg-rose-500", warn: "bg-amber-600 hover:bg-amber-500", ok: "bg-emerald-600 hover:bg-emerald-500" }[tone];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">{title}</h3>
        {description && <div className="text-xs text-slate-500 dark:text-slate-400 mb-4">{description}</div>}
        {children && <div className="space-y-3 mb-3">{children}</div>}
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
          Reason {requireReason ? "(saved in the audit log)" : "(optional)"}
        </label>
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
        {error && <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} disabled={saving} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs">
            Cancel
          </button>
          <button
            onClick={() => void confirm()}
            disabled={saving}
            className={`px-4 py-2 font-semibold rounded-xl text-xs text-white disabled:opacity-60 inline-flex items-center gap-1.5 ${confirmTone}`}
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Fetches a server page for the given params; `loading` is true while the shown data belongs to older params.
 * `reload()` refetches the same params.
 */
export function useServerList<T, P>(params: P, fetcher: (params: P) => Promise<T>) {
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify(params) + "#" + nonce;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetcher(JSON.parse(key.slice(0, key.lastIndexOf("#"))) as P).then(
      (data) => !cancelled && setResult({ key, data }),
      (err: unknown) => !cancelled && setResult((prev) => ({ key, data: prev?.data, error: errorMessage(err, "Could not load") })),
    );
    return () => {
      cancelled = true;
    };
    // fetcher is a module-level api function
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return {
    data: result?.data,
    loading: result?.key !== key,
    error: result?.key === key ? (result?.error ?? null) : null,
    reload: () => setNonce((n) => n + 1),
    patch: (update: (data: T) => T) => setResult((prev) => (prev?.data ? { ...prev, data: update(prev.data) } : prev)),
  };
}

/** Admin changes to one record, newest first, with before → after values. */
export function AuditHistory({
  entries,
  formatDate,
}: {
  entries: { id: string; action: string; actorName: string; reason?: string | null; details?: unknown; createdAt: string }[];
  formatDate: (iso: string) => string;
}) {
  if (entries.length === 0) return <p className="text-xs text-slate-500">No admin changes yet.</p>;
  return (
    <ul className="space-y-3">
      {entries.map((h) => {
        const changes = (h.details as { changes?: Record<string, { from: unknown; to: unknown }> } | null)?.changes;
        return (
          <li key={h.id} className="text-xs border-l-2 border-rose-200 dark:border-rose-900 pl-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">{h.action}</span>
              <span className="text-[10px] text-slate-400 shrink-0">{formatDate(h.createdAt)}</span>
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              {h.actorName}
              {h.reason ? ` — ${h.reason}` : ""}
            </div>
            {changes && (
              <div className="mt-1 font-mono text-[10px] text-slate-500 space-y-0.5">
                {Object.entries(changes).map(([field, c]) => (
                  <div key={field}>
                    {field}: {String(c.from ?? "—")} → {String(c.to ?? "—")}
                  </div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export type FieldDef = {
  key: string;
  label: string;
  type: "text" | "number" | "textarea" | "boolean" | "select";
  options?: string[];
  /** Spans both columns. */
  wide?: boolean;
};

function fieldValue(def: FieldDef, raw: string | boolean): unknown {
  if (def.type === "boolean") return Boolean(raw);
  const text = String(raw).trim();
  if (def.type === "number") return text === "" ? null : Number(text);
  return text === "" ? null : text;
}

/**
 * Edits a record's fields in place and saves only what changed, after a reason dialog that shows before → after.
 * `onSave` receives the changed fields (typed by FieldDef) and the reason.
 */
export function RecordEditor(props: Parameters<typeof RecordEditorForm>[0]) {
  // Remount the form whenever the saved values change (e.g. after a save), so it starts from them.
  const recordKey = JSON.stringify(props.fields.map((f) => props.record[f.key]));
  return <RecordEditorForm key={recordKey} {...props} />;
}

function RecordEditorForm({
  title = "Details",
  fields,
  record,
  canEdit,
  onSave,
}: {
  title?: string;
  fields: FieldDef[];
  record: Record<string, unknown>;
  canEdit: boolean;
  onSave: (changes: Record<string, unknown>, reason: string) => Promise<void>;
}) {
  const initial = () => Object.fromEntries(fields.map((f) => [f.key, f.type === "boolean" ? Boolean(record[f.key]) : record[f.key] == null ? "" : String(record[f.key])]));
  const [form, setForm] = useState<Record<string, string | boolean>>(initial);
  const [confirming, setConfirming] = useState(false);

  const changes: Record<string, unknown> = {};
  for (const f of fields) {
    const value = fieldValue(f, form[f.key] ?? "");
    if (f.type === "number" && value !== null && Number.isNaN(value)) continue;
    if ((record[f.key] ?? null) !== value) changes[f.key] = value;
  }
  const count = Object.keys(changes).length;

  return (
    <Card
      title={title}
      right={
        canEdit && (
          <button disabled={!count} onClick={() => setConfirming(true)} className={buttonClass("primary")}>
            Save {count ? `${count} change${count > 1 ? "s" : ""}` : ""}
          </button>
        )
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {fields.map((f) => (
          <label key={f.key} className={f.wide || f.type === "textarea" ? "sm:col-span-2" : ""}>
            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{f.label}</span>
            {f.type === "textarea" ? (
              <textarea rows={4} disabled={!canEdit} value={String(form[f.key] ?? "")} onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))} className={inputClass} />
            ) : f.type === "boolean" ? (
              <span className="flex items-center gap-2 py-2">
                <input type="checkbox" disabled={!canEdit} checked={Boolean(form[f.key])} onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.checked }))} className="h-4 w-4 accent-rose-600" />
                <span className="text-xs text-slate-600 dark:text-slate-400">{form[f.key] ? "Yes" : "No"}</span>
              </span>
            ) : f.type === "select" ? (
              <Select disabled={!canEdit} value={String(form[f.key] ?? "")} onValueChange={(v) => setForm((p) => ({ ...p, [f.key]: v }))}>
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(f.options ?? []).map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <input type={f.type} disabled={!canEdit} value={String(form[f.key] ?? "")} onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))} className={inputClass} />
            )}
          </label>
        ))}
      </div>
      {confirming && (
        <ReasonDialog
          title="Save changes"
          description={
            <ul className="font-mono text-[11px] space-y-0.5">
              {Object.entries(changes).map(([k, v]) => (
                <li key={k}>
                  {k}: {String(record[k] ?? "—")} → {String(v ?? "—")}
                </li>
              ))}
            </ul>
          }
          confirmLabel="Save"
          onConfirm={(reason) => onSave(changes, reason)}
          onClose={() => setConfirming(false)}
        />
      )}
    </Card>
  );
}

/** "Export CSV" button; shown only to roles allowed to export (the server checks too). */
export function ExportButton({ onExport, visible = true }: { onExport: () => Promise<void>; visible?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!visible) return null;
  return (
    <span className="inline-flex items-center gap-2">
      <button
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await onExport();
          } catch (err) {
            setError(errorMessage(err, "Export failed"));
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
        className={buttonClass()}
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Export CSV
      </button>
      {error && <span className="text-[11px] text-rose-600">{error}</span>}
    </span>
  );
}

/** Selected-rows bar: "N selected" plus action buttons, shown while anything is selected. */
export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: React.ReactNode }) {
  if (!count) return null;
  return (
    <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-900 text-white shadow-lg text-xs">
      <span className="font-semibold">{count} selected</span>
      <button onClick={onClear} className="underline text-slate-300 hover:text-white">clear</button>
      <span className="flex-1" />
      {children}
    </div>
  );
}

export function bulkSummary(r: { done: number; total: number; failed: { id: number; error?: string }[] }) {
  return r.failed.length
    ? `${r.done} of ${r.total} done. Failed: ${r.failed.map((f) => `#${f.id} (${f.error})`).join(", ")}`
    : `All ${r.done} done.`;
}

const EMPTY = "__empty__";

/**
 * Admin dropdown on the shared ui/select. Accepts "" as an option value (e.g. "All cities"),
 * which the underlying Radix select does not allow on its own.
 */
export function AdminSelect({
  value,
  onChange,
  options,
  placeholder,
  disabled,
  className,
  size,
  "aria-label": ariaLabel,
}: {
  value: string | number;
  onChange: (value: string) => void;
  options: { value: string | number; label: React.ReactNode }[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "default";
  "aria-label"?: string;
}) {
  const enc = (v: string | number) => (String(v) === "" ? EMPTY : String(v));
  const hasEmpty = options.some((o) => String(o.value) === "");
  const current = String(value) === "" && !hasEmpty ? undefined : enc(value);
  return (
    <Select value={current} onValueChange={(v) => onChange(v === EMPTY ? "" : v)} disabled={disabled}>
      <SelectTrigger size={size} aria-label={ariaLabel} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={enc(o.value)} value={enc(o.value)}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
