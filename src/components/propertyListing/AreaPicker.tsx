"use client";

import React, { useState } from "react";
import { Check } from "lucide-react";
import { get, useFormContext } from "react-hook-form";
import { cn } from "@/components/ui/utils";
import type { FieldConfig, FormValues } from "@/features/propertyListing/formConfig/types";
import { localText } from "@/features/propertyListing/formConfig/terms";
import { FieldRenderer } from "./fields/FieldRenderer";

/**
 * The three building areas. Most people know one number, so it is one box and "which area is this?", with every choice
 * explained. Someone who knows more than one gets a named box for each instead of the picker.
 */
export const AREA_TYPE_IDS = ["details.carpetArea", "details.builtUpArea", "details.superBuiltUpArea"];

export const TYPE_INFO: Record<string, { name: string; tip: string }> = {
  "details.carpetArea": { name: "Carpet area", tip: "Usable floor inside the walls" },
  "details.builtUpArea": { name: "Built-up area", tip: "Carpet + walls and balconies" },
  "details.superBuiltUpArea": { name: "Super built-up area", tip: "Built-up + share of lobby, lift, stairs" },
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
  const countryCode = get(values, "location.countryCode") as string | undefined;
  const filledIds = fields.filter((f) => filled(get(values, f.id))).map((f) => f.id);
  const [active, setActive] = useState<string>(filledIds[0] ?? fields[0].id);
  // A listing saved with two or three areas opens with all of them showing.
  const [showAll, setShowAll] = useState(filledIds.length > 1);

  // Two numbers can also meet later (property type changed and back): show both, never save one that isn't on screen.
  if (filledIds.length > 1 && !showAll) setShowAll(true);

  // Follow the area that holds the number, so the box is never empty while an area is saved.
  const currentId = filledIds.length && !filledIds.includes(active) ? filledIds[0] : active;
  const current = fields.find((f) => f.id === currentId) ?? fields[0];
  const hasValue = filled(get(values, current.id));

  // Switching the type moves the typed number (and unit) to that field, so only one area is saved.
  const pick = (id: string) => {
    if (id === current.id) return;
    const v = form.getValues(current.id);
    const unit = form.getValues(`${current.id}Unit`);
    if (unit) form.setValue(`${id}Unit`, unit, { shouldDirty: true });
    if (filled(v) && !filled(form.getValues(id))) {
      // Emptied first, so there are never two numbers at once.
      form.setValue(current.id, undefined, { shouldDirty: true });
      form.setValue(id, v, { shouldDirty: true, shouldValidate: true });
    }
    form.clearErrors(current.id);
    setActive(id);
  };

  if (showAll) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">Fill the ones you know. One is enough.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((f, i) => (
            // The first field's container id is on the wrapper around this picker.
            <div key={f.id} id={i > 0 ? `field-container-${f.id}` : undefined} className="min-w-0">
              <FieldRenderer
                field={{ ...f, helpText: TYPE_INFO[f.id]?.tip, hideOptionalTag: true, requiredWhen: undefined }}
                values={values}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <FieldRenderer
        key={current.id}
        field={{
          ...current,
          // With a single kind of area there is nothing to pick, so the box says which one it is.
          label: fields.length > 1 ? "Property area" : current.label,
          placeholder: "e.g. 1200",
          required,
          requiredWhen: undefined,
        }}
        values={values}
      />
      {fields.length > 1 && (
        <div role="group" aria-label="Which area is this?">
          <p className="mb-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">Which area is this?</p>
          <div
            className={cn(
              "grid divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800",
              "sm:divide-x sm:divide-y-0",
              fields.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2",
            )}
          >
            {fields.map((f) => {
              const on = f.id === current.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(f.id)}
                  className={cn(
                    "flex items-start gap-2.5 px-3.5 py-2.5 text-left transition",
                    on ? "bg-emerald-50 dark:bg-emerald-950/40" : "bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      on ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 dark:border-slate-600",
                    )}
                  >
                    {on && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-semibold", on ? "text-emerald-800 dark:text-emerald-300" : "text-slate-800 dark:text-slate-200")}>
                      {localText(TYPE_INFO[f.id]?.name ?? f.label, countryCode)}
                    </span>
                    <span className="block text-[13px] text-slate-500 dark:text-slate-400">{localText(TYPE_INFO[f.id]?.tip, countryCode)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {fields.length > 1 && hasValue && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="text-sm font-semibold text-sky-700 hover:underline dark:text-sky-400"
        >
          + I know the other {fields.length > 2 ? "areas" : "area"} too
        </button>
      )}
    </div>
  );
}
