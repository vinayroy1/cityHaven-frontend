"use client";

/**
 * Mounted with key={org.id + updatedAt}, so the form resets when the org changes or is saved.
 *
 * Organization profile settings: name, type, logo and address (Owner / Admin), plus
 * "Leave organization" for members and "Archive organization" for the Owner.
 */
import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, LogOut, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  type Organization,
  useArchiveOrganizationMutation,
  useRemoveOrganizationMemberMutation,
  useUpdateOrganizationMutation,
} from "@/features/organizations/api";
import { useGetPresignedUploadUrlMutation } from "@/features/propertyListing/api";
import { compressImage } from "@/lib/utils/imageCompression";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ORG_TYPES = [
  { value: "AGENCY", label: "Agency" },
  { value: "BUILDER", label: "Builder" },
  { value: "COMPANY", label: "Company" },
  { value: "OWNER_COMPANY", label: "Owner company" },
];

const input =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-rose-400 focus:ring-1 focus:ring-rose-400 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

const errorText = (e: unknown, fallback: string) =>
  (e as { data?: { message?: string } })?.data?.message || fallback;

export function OrgSettingsPanel({ org, onLeft }: { org: Organization; onLeft: () => void }) {
  const role = org.role?.name;
  const canEdit = role === "OWNER" || role === "ADMIN";
  const isOwner = role === "OWNER";

  const [name, setName] = useState(org.name);
  const [type, setType] = useState(org.type || "AGENCY");
  const [address, setAddress] = useState(org.address || "");
  const [logo, setLogo] = useState(org.logo || "");
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState<"leave" | "archive" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [updateOrg, { isLoading: saving }] = useUpdateOrganizationMutation();
  const [archiveOrg, { isLoading: archiving }] = useArchiveOrganizationMutation();
  const [removeMember, { isLoading: leaving }] = useRemoveOrganizationMemberMutation();
  const [presign] = useGetPresignedUploadUrlMutation();

  const dirty = name.trim() !== org.name || type !== (org.type || "AGENCY") || address.trim() !== (org.address || "") || logo !== (org.logo || "");

  const uploadLogo = async (original: File) => {
    if (!original.type.startsWith("image/")) return toast.error("Choose a JPG, PNG or WebP image.");
    setUploading(true);
    try {
      const file = await compressImage(original, { maxDimension: 512, quality: 0.9 }).catch(() => original);
      if (file.size > 5 * 1024 * 1024) throw new Error("Logo must be under 5 MB.");
      const signed = await presign({
        fileName: file.name,
        contentType: file.type || "image/webp",
        category: "organizations",
        entityId: org.id,
        subFolder: "logo",
      }).unwrap();
      const res = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type || "image/webp" }, body: file });
      if (!res.ok) throw new Error("Upload failed. Please try again.");
      setLogo(signed.publicUrl);
    } catch (e) {
      toast.error((e as Error)?.message || "Couldn't upload the logo.");
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error("Organization name needs at least 2 characters.");
    try {
      await updateOrg({ orgId: org.id, name: name.trim(), type, address: address.trim() || null, logo: logo || null }).unwrap();
      toast.success("Organization details saved");
    } catch (err) {
      toast.error(errorText(err, "Couldn't save organization details."));
    }
  };

  const doConfirm = async () => {
    try {
      if (confirm === "archive") {
        await archiveOrg(org.id).unwrap();
        toast.success(`${org.name} archived`);
      } else if (confirm === "leave" && org.membershipId) {
        await removeMember({ orgId: org.id, memberId: org.membershipId }).unwrap();
        toast.success(`You left ${org.name}`);
      }
      setConfirm(null);
      onLeft();
    } catch (err) {
      toast.error(errorText(err, confirm === "archive" ? "Couldn't archive the organization." : "Couldn't leave the organization."));
    }
  };

  return (
    <section className="rounded-xl sm:rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2">
        <Settings2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
        <h2 className="text-xs sm:text-sm font-black text-slate-950 dark:text-white">Organization settings</h2>
      </div>
      {!canEdit && <p className="mt-1 text-[11px] text-slate-500">Only the Owner or an Admin can change these details.</p>}

      <form onSubmit={save} className="mt-3 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-lg font-black text-slate-400 dark:border-slate-700 dark:bg-slate-800">
            {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded logo on any host */}
            {logo ? <img src={logo} alt={`${name} logo`} className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                {logo ? "Change logo" : "Upload logo"}
              </button>
              {logo && (
                <button type="button" onClick={() => setLogo("")} className="text-xs font-semibold text-slate-500 hover:text-rose-600">
                  Remove
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void uploadLogo(f);
                }}
              />
            </div>
          )}
        </div>

        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} maxLength={140} className={`${input} mt-1`} />
        </label>
        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Type
          <Select value={type} onValueChange={setType} disabled={!canEdit}>
            <SelectTrigger className="mt-1 font-normal"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ORG_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
          Office address
          <textarea value={address} onChange={(e) => setAddress(e.target.value)} disabled={!canEdit} maxLength={500} rows={2} className={`${input} mt-1 resize-none`} />
        </label>
        {canEdit && (
          <button
            type="submit"
            disabled={!dirty || saving || uploading}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save changes
          </button>
        )}
      </form>

      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
        {isOwner ? (
          <>
            <button
              type="button"
              onClick={() => setConfirm("archive")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Archive organization
            </button>
            <p className="mt-1 text-[10px] text-slate-500">Move or delete its listings first. To leave instead, transfer ownership to another member.</p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm("leave")}
            disabled={!org.membershipId}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-50 dark:text-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" /> Leave organization
          </button>
        )}
      </div>

      {confirm && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setConfirm(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-slate-950 dark:text-white">
              {confirm === "archive" ? `Archive ${org.name}?` : `Leave ${org.name}?`}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {confirm === "archive"
                ? "Members lose access and pending invites are cancelled. This only works when the organization has no listings and no active plan."
                : "You'll lose access to its listings, leads and shared credits. An Owner or Admin can invite you again later."}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirm(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void doConfirm()}
                disabled={archiving || leaving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {(archiving || leaving) && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirm === "archive" ? "Archive" : "Leave"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
