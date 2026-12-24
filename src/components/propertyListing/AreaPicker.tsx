"use client";

import React, { useState } from "react";
import { get, useFormContext } from "react-hook-form";
import { cn } from "@/components/ui/utils";
import type { FieldConfig, FormValues } from "@/features/propertyListing/formConfig/types";
import { FieldRenderer } from "./fields/FieldRenderer";

/** The three building areas; one box with a type picker replaces three "(Optional)" boxes. */
export const AREA_TYPE_IDS = ["details.carpetArea", "details.builtUpArea", "details.superBuiltUpArea"];

const TYPE_INFO: Record<string, { chip: string; tip: string }> = {
  "details.carpetArea": { chip: "Carpet", tip: "Carpet area: the usable floor inside the walls." },
  "details.builtUpArea": { chip: "Built-up", tip: "Built-up area: carpet area plus walls and balconies." },
  "details.superBuiltUpArea": {
    chip: "Super built-up",
    tip: "Super built-up area: built-up plus a share of lobbies, lifts and stairs (the builder's figure).",
  },
};

const filled = (v: unknown) => v !== undefined && v !== null && v !== "" && !(typeof v === "number" && Number.isNaN(v));

export function AreaPicker({
  fields,
  values,
  required,
}: {
  /** The visible area-type fields, in config order. */
  fields: FieldConfig[];
  values: FormValues;
  required: boolean;
}) {
  const form = useFormContext();
  const filledIds = fields.filter((f) => filled(get(values, f.id))).map((f) => f.id);
  const [active, setActive] = useState<string>(filledIds[0] ?? fields[0].id);
  // A listing saved with two or three areas opens with all of them showing.
  const [showAll, setShowAll] = useState(filledIds.length > 1);

  const current = fields.find((f) => f.id === active) ?? fields[0];
  const others = fields.filter((f) => f.id !== current.id);

  // Switching the type moves the typed number (and unit) to that field, so only one area is saved.
  const pick = (id: string) => {
    if (id === current.id) return;
    if (!showAll) {
      const v = form.getValues(current.id);
      const unit = form.getValues(`${current.id}Unit`);
      if (filled(v) && !filled(form.getValues(id))) {
        form.setValue(id, v, { shouldDirty: true, shouldValidate: true });
        if (unit) form.setValue(`${id}Unit`, unit, { shouldDirty: true });
        form.setValue(current.id, undefined, { shouldDirty: true });
      }
      form.clearErrors(current.id);
    }
    setActive(id);
  };

  return (
    <div className="space-y-3">
      <FieldRenderer
        key={current.id}
        field={{ ...current, label: "Property area", placeholder: "e.g. 1200", required, requiredWhen: undefined }}
        values={values}
      />
      {fields.length > 1 && (
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">Area type</p>
          <div className="flex flex-wrap gap-2">
            {fields.map((f) => {
              const on = f.id === current.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(f.id)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                    on
                      ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
                  )}
                >
                  {TYPE_INFO[f.id]?.chip ?? f.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[13px] text-slate-500 dark:text-slate-400">ⓘ {TYPE_INFO[current.id]?.tip}</p>
        </div>
      )}
      {others.length > 0 &&
        (showAll ? (
          <div className="grid gap-4 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-slate-800">
            {others.map((f) => (
              <div key={f.id} id={`field-container-${f.id}`} className="min-w-0">
                <FieldRenderer field={{ ...f, requiredWhen: undefined }} values={values} />
              </div>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="text-sm font-semibold text-sky-700 hover:underline dark:text-sky-400"
          >
            + Add another area type
          </button>
        ))}
    </div>
  );
}
