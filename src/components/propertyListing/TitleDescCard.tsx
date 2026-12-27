"use client";

import React, { useState } from "react";
import { Pencil } from "lucide-react";
import { cn } from "@/components/ui/utils";
import type { FormValues, SectionConfig } from "@/features/propertyListing/formConfig/types";
import { SectionRenderer } from "./SectionRenderer";
import { sectionCard } from "./theme";

/** The title and description written from the answers, with the boxes one tap away. */
export function TitleDescCard({
  section,
  values,
  title,
  description,
  missing,
  startOpen,
}: {
  section: SectionConfig;
  values: FormValues;
  title: string;
  description: string;
  /** Publishing found the title empty: show the box. */
  missing: boolean;
  startOpen: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  if (open || missing) return <SectionRenderer section={section} values={values} />;
  return (
    <section id="field-container-meta.title" className={sectionCard}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Title &amp; description</h3>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="-my-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 px-1 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
        </button>
      </div>
      {title ? (
        <>
          <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{title}</p>
          {description && <p className={cn("mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400")}>{description}</p>}
        </>
      ) : (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">We write these for you from your answers.</p>
      )}
    </section>
  );
}
