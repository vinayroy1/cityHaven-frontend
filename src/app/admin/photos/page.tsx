"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Images } from "lucide-react";
import { photosHref, type PhotoKind } from "@/features/admin/PhotoManager";
import { AdminPageHeader, buttonClass, Card, inputClass } from "@/features/admin/ui";

const KINDS: { kind: PhotoKind; label: string }[] = [
  { kind: "property", label: "Property listing (sale / rent / PG)" },
  { kind: "project", label: "New project" },
  { kind: "flatmate", label: "Flatmate listing" },
  { kind: "stay", label: "Stay / hotel" },
  { kind: "interior", label: "Interior business" },
  { kind: "interior-project", label: "Interior portfolio project" },
  { kind: "architect", label: "Architect" },
  { kind: "architect-project", label: "Architect project" },
  { kind: "construction", label: "Construction company" },
  { kind: "construction-project", label: "Construction project" },
  { kind: "pandit", label: "Pandit / Vastu" },
];

export default function AdminPhotosLookupPage() {
  const router = useRouter();
  const [kind, setKind] = useState<PhotoKind>("property");
  const [id, setId] = useState("");
  const n = Number(id.replace(/\D/g, ""));
  return (
    <div className="space-y-6">
      <AdminPageHeader icon={Images} title="Listing photos" subtitle="Remove unwanted photos (phone numbers, watermarks, unrelated pictures) or change their order on any listing." />
      <Card>
        <form
          className="grid gap-3 p-5 sm:grid-cols-[1fr_160px_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (n > 0) router.push(photosHref(kind, n));
          }}
        >
          <label className="text-xs font-semibold">
            Listing type
            <select value={kind} onChange={(e) => setKind(e.target.value as PhotoKind)} className={`${inputClass} mt-1`}>
              {KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold">
            ID
            <input value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" placeholder="e.g. 1149" className={`${inputClass} mt-1`} />
          </label>
          <button type="submit" disabled={!(n > 0)} className={`${buttonClass("primary")} disabled:opacity-40`}>Open photos</button>
        </form>
        <p className="px-5 pb-5 text-xs text-slate-500">You can also use the “Edit photos” button on any listing&apos;s admin page.</p>
      </Card>
    </div>
  );
}
