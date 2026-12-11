"use client";

/**
 * "Verify your organization": current status, staff notes, submitted registrations (GSTIN, RERA, ...)
 * and a form for Owner / Admin to add one with its certificate (stored in the private bucket).
 */
import React, { useRef, useState } from "react";
import { BadgeCheck, Clock, FileText, Loader2, Paperclip, ShieldAlert, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  type Organization,
  type OrgRegistrationType,
  useOrganizationRegistrationsQuery,
  usePresignOrganizationRegistrationMutation,
  useRemoveOrganizationRegistrationMutation,
  useSubmitOrganizationRegistrationMutation,
} from "@/features/organizations/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { gateImageForUpload } from "@/lib/utils/imageCompression";

const TYPES: { value: OrgRegistrationType; label: string; hint: string }[] = [
  { value: "GSTIN", label: "GSTIN", hint: "15-character GST number" },
  { value: "RERA", label: "RERA registration", hint: "Agent or project RERA number" },
  { value: "PAN", label: "Company PAN", hint: "10-character PAN" },
  { value: "INCORPORATION", label: "Certificate of incorporation", hint: "CIN / LLPIN" },
  { value: "TRADE_LICENSE", label: "Trade / shop licence", hint: "Licence number" },
  { value: "OTHER", label: "Other registration", hint: "Registration number" },
];
const typeLabel = (t: string) => TYPES.find((x) => x.value === t)?.label ?? t.replace(/_/g, " ");

const STATUS: Record<string, { label: string; tone: string; icon: React.ComponentType<{ className?: string }>; text: string }> = {
  VERIFIED: { label: "Verified", tone: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300", icon: ShieldCheck, text: "Your organization is verified." },
  PENDING_REVIEW: { label: "In review", tone: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300", icon: Clock, text: "Our team is reviewing your details. Add your GSTIN or RERA to speed this up." },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300", icon: ShieldAlert, text: "Please add or correct the details below. Submitting sends it back for review." },
  REJECTED: { label: "Not approved", tone: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300", icon: XCircle, text: "Verification wasn't approved. Submit correct details to ask for another review." },
  SUSPENDED: { label: "Suspended", tone: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300", icon: XCircle, text: "This organization is suspended. Contact support." },
};

const REG_TONE: Record<string, string> = {
  APPROVED: "text-emerald-700 dark:text-emerald-400",
  REJECTED: "text-rose-600 dark:text-rose-400",
  PENDING: "text-slate-500",
  UNDER_REVIEW: "text-sky-600",
};

const input =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-rose-400 focus:ring-1 focus:ring-rose-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

export function OrgVerificationPanel({ org }: { org: Organization }) {
  const canSubmit = org.role?.name === "OWNER" || org.role?.name === "ADMIN";
  const status = STATUS[org.verificationStatus || "PENDING_REVIEW"] ?? STATUS.PENDING_REVIEW;
  const StatusIcon = status.icon;

  const { data: registrations = [], isLoading } = useOrganizationRegistrationsQuery(org.id);
  const [presign] = usePresignOrganizationRegistrationMutation();
  const [submit, { isLoading: submitting }] = useSubmitOrganizationRegistrationMutation();
  const [remove] = useRemoveOrganizationRegistrationMutation();

  const [type, setType] = useState<OrgRegistrationType>("GSTIN");
  const [number, setNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [formOpen, setFormOpen] = useState(false);
  const showForm = canSubmit && (formOpen || registrations.length === 0) && org.verificationStatus !== "SUSPENDED";

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (number.trim().length < 3) return toast.error("Enter the registration number.");
    setUploading(true);
    try {
      let documentKey: string | null = null;
      if (file) {
        const up = await gateImageForUpload(file); // PDFs pass through unchanged
        if (up.size > 10 * 1024 * 1024) throw new Error("File must be under 10 MB.");
        const contentType = up.type || "application/pdf";
        const slot = await presign({ orgId: org.id, fileName: up.name, contentType }).unwrap();
        const res = await fetch(slot.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: up });
        if (!res.ok) throw new Error("Upload failed. Please try again.");
        documentKey = slot.key;
      }
      await submit({ orgId: org.id, registrationType: type, number: number.trim(), documentKey }).unwrap();
      toast.success("Submitted for verification");
      setNumber("");
      setFile(null);
      setFormOpen(false);
    } catch (err) {
      const msg = (err as { data?: { message?: string } })?.data?.message || (err as Error)?.message;
      toast.error(msg || "Couldn't submit. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2">
        <BadgeCheck className="h-4 w-4 text-rose-600 dark:text-rose-400" />
        <h2 className="text-xs sm:text-sm font-black text-slate-950 dark:text-white">Verification</h2>
      </div>

      <div className={`mt-3 flex items-start gap-2 rounded-lg border p-2.5 text-xs ${status.tone}`}>
        <StatusIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0">
          <p className="font-bold">{status.label}</p>
          <p className="mt-0.5 leading-relaxed">{status.text}</p>
          {org.verificationNotes && org.verificationStatus !== "VERIFIED" && (
            <p className="mt-1 break-words font-medium [overflow-wrap:anywhere]">Note from our team: {org.verificationNotes}</p>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-slate-400" /></div>
      ) : registrations.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {registrations.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-850">
              <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-200">{typeLabel(r.registrationType)}: <span className="font-mono">{r.number}</span></p>
                <p className={`text-[10px] font-semibold ${REG_TONE[r.status] ?? "text-slate-500"}`}>
                  {r.status === "APPROVED" ? "Approved" : r.status === "REJECTED" ? "Not accepted" : "Awaiting review"}
                  {r.hasDocument ? " · certificate attached" : " · no certificate"}
                </p>
              </div>
              {canSubmit && r.status !== "APPROVED" && (
                <button
                  type="button"
                  aria-label="Remove"
                  onClick={() => void remove({ orgId: org.id, registrationId: r.id }).unwrap().catch(() => toast.error("Couldn't remove it."))}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {showForm ? (
        <form onSubmit={onSubmit} className="mt-3 space-y-2.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Registration
            <Select value={type} onValueChange={(v) => setType(v as OrgRegistrationType)}>
              <SelectTrigger className="mt-1 font-normal"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
            Number
            <input value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())} placeholder={TYPES.find((t) => t.value === type)?.hint} maxLength={80} className={`${input} mt-1 font-mono`} />
          </label>
          <div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Paperclip className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{file ? file.name : "Attach certificate (PDF or photo, optional)"}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <p className="mt-1 text-[10px] text-slate-500">Only Awasio verification staff can see the file.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {(submitting || uploading) && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Submit for verification
            </button>
            {registrations.length > 0 && (
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : canSubmit && org.verificationStatus !== "SUSPENDED" ? (
        <button type="button" onClick={() => setFormOpen(true)} className="mt-3 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400">
          + Add another registration
        </button>
      ) : !canSubmit && registrations.length === 0 ? (
        <p className="mt-3 text-[11px] text-slate-500">The Owner or an Admin can submit registration details.</p>
      ) : null}
    </section>
  );
}
