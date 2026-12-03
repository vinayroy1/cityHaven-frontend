"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PhotoManager, type PhotoKind } from "@/features/admin/PhotoManager";

export default function AdminPhotosPage() {
  const params = useParams();
  const kind = String(params?.kind ?? "") as PhotoKind;
  const id = Number(params?.id);
  return (
    <div className="space-y-4">
      <Link href="/admin/photos" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600">
        <ArrowLeft className="w-3.5 h-3.5" /> Find another listing
      </Link>
      {id > 0 ? <PhotoManager key={`${kind}-${id}`} kind={kind} id={id} /> : <p className="text-xs text-slate-500">Bad listing id.</p>}
    </div>
  );
}
