"use client";

import React, { useState } from "react";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { get, useFormContext } from "react-hook-form";
import { cn } from "@/components/ui/utils";
import { evaluateCondition } from "@/features/propertyListing/formConfig/conditions";
import type { FormValues, SectionConfig } from "@/features/propertyListing/formConfig/types";
import { isFieldFilled } from "@/features/propertyListing/formConfig/validation";
import { isFieldShown, isSectionShown, localText } from "@/features/propertyListing/formConfig/terms";
import { FieldRenderer } from "./fields/FieldRenderer";
import { AREA_TYPE_IDS, AreaPicker } from "./AreaPicker";
import { errorText, sectionCard } from "./theme";
import { missingRing, useMissingIds, useShowMissing } from "./showMissing";

const FULL_WIDTH_TYPES = new Set(["textarea", "chip-radio", "chip-multi", "chip-add", "chip-flags", "media", "price", "brokerage", "coworking-plans"]);

export function SectionRenderer({
  section,
  values,
  bare = false,
}: {
  section: SectionConfig;
  values: FormValues;
  /** Fields only, without the card around them (inside another card). */
  bare?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(Boolean(section.defaultCollapsed));
  const [tab, setTab] = useState(0);
  const showMissing = useShowMissing();
  const stepMissing = useMissingIds();

  if (!isSectionShown(section, values)) return null;
  const countryCode = (values as { location?: { countryCode?: string } }).location?.countryCode;

  const visibleFields = section.fields.filter((f) => isFieldShown(f, values));
  if (visibleFields.length === 0) return null;

  const requiredFields = visibleFields.filter(
    (f) => f.required || (f.requiredWhen ? evaluateCondition(values, f.requiredWhen) : false),
  );
  const missingInThisSection = requiredFields.filter((f) => !isFieldFilled(values, f.id));
  // "Any one of these" sections count as mandatory when their condition holds.
  const requireAnyOn = section.requireAny === true || (typeof section.requireAny === "object" && evaluateCondition(values, section.requireAny));
  const anyFilled = visibleFields.some((f) => isFieldFilled(values, f.id));
  // Building areas: one "Property area" box with a type picker instead of three optional boxes.
  const areaFields = visibleFields.filter((f) => AREA_TYPE_IDS.includes(f.id));
  // Price with its "negotiable" checkbox: one row on phones too (not the very narrowest), the checkbox only as wide as its text.
  const besidePrice = (i: number) => visibleFields[i]?.type === "checkbox" && Boolean(visibleFields[i - 1]?.halfWidth);
  const priceRow = visibleFields.some((_, i) => besidePrice(i));
  // Photos live in meta.draftState (not the field value): at least one is required to publish.
  const isPhotoSection = visibleFields.some((f) => f.type === "media");
  const photoAdded = ((values as { meta?: { draftState?: { mediaUploads?: Array<{ type?: string; error?: string }> } } }).meta?.draftState?.mediaUploads ?? [])
    .some((m) => !m.error && !String(m.type || "").startsWith("video"));

  const photoMissing = showMissing && isPhotoSection && !photoAdded;
  const anyMissing = showMissing && !isPhotoSection && requireAnyOn && !anyFilled;
  const missingIds = new Set([...missingInThisSection.map((f) => f.id), ...visibleFields.map((f) => f.id)].filter((id) => stepMissing.has(id) || (showMissing && missingInThisSection.some((f) => f.id === id))));
  const sectionNote = photoMissing ? "Required: add at least 1 photo" : anyMissing ? "Required: fill at least one of these" : null;

  return (
    <section className={cn(!bare && sectionCard, (photoMissing || anyMissing) && missingRing)}>
      {(section.title || section.collapsible) && (
        <button
          type="button"
          disabled={!section.collapsible}
          onClick={() => section.collapsible && setCollapsed((c) => !c)}
          className="flex w-full items-start justify-between gap-3 text-left"
        >
          <div className="flex items-start gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {section.title && (
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">{localText(section.title, countryCode)}</h3>
                )}
                {isPhotoSection ? (
                  photoAdded ? (
                    <span className="rounded-full border border-emerald-200/90 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                      ✓ Photo added
                    </span>
                  ) : (
                    <span className="rounded-full border border-rose-200/90 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                      Mandatory · min 1 photo
                    </span>
                  )
                ) : requireAnyOn ? (
                  anyFilled ? (
                    <span className="rounded-full border border-emerald-200/90 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                      ✓ Mandatory filled
                    </span>
                  ) : (
                    <span className="rounded-full border border-amber-200/90 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                      Mandatory
                    </span>
                  )
                ) : requiredFields.length === 0 ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    Optional
                  </span>
                ) : missingInThisSection.length > 0 ? (
                  <span className="rounded-full border border-amber-200/90 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    {missingInThisSection.length} mandatory {missingInThisSection.length === 1 ? "field" : "fields"}
                  </span>
                ) : (
                  <span className="rounded-full border border-emerald-200/90 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                    ✓ Mandatory filled
                  </span>
                )}
              </div>
              {/* With a single box its own * says it. */}
              {section.requiredHint && areaFields.length === 0 && (visibleFields.length > 1 || visibleFields[0].type === "coworking-plans") && (missingInThisSection.length > 0 || !anyFilled) &&
                (typeof section.requireAny !== "object" || evaluateCondition(values, section.requireAny)) && (
                <p className="mt-0.5 text-sm font-medium text-rose-500">{section.requiredHint}</p>
              )}
              {sectionNote && (
                <p className={cn(errorText, "mt-1 flex items-center gap-1 text-sm")}>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {sectionNote}
                </p>
              )}
              {section.description && (
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{localText(section.description, countryCode)}</p>
              )}
            </div>
          </div>
          {section.collapsible && (
            <ChevronDown
              className={cn(
                "mt-1 h-4 w-4 shrink-0 text-slate-400 transition",
                !collapsed && "rotate-180",
              )}
            />
          )}
        </button>
      )}

      {!collapsed && section.layout === "tabs" && (
        <TabbedFields fields={visibleFields} values={values} tab={Math.min(tab, visibleFields.length - 1)} onTab={setTab} />
      )}

      {!collapsed && section.layout !== "tabs" && (
        <div
          className={cn(
            "grid sm:grid-cols-2",
            priceRow
              ? "gap-2.5 max-sm:min-[350px]:grid-cols-[minmax(0,1fr)_auto] sm:gap-4"
              : section.mobileColumns === 2
                ? "grid-cols-2 gap-2.5 sm:gap-4"
                : "gap-4",
            section.title && "mt-4",
          )}
        >
          {visibleFields.map((field, i) => {
            if (areaFields.length && AREA_TYPE_IDS.includes(field.id)) {
              if (field.id !== areaFields[0].id) return null;
              return (
                <div key="area-picker" id={`field-container-${field.id}`} className={cn(section.mobileColumns === 2 ? "col-span-2" : "sm:col-span-2", "min-w-0")}>
                  <AreaPicker fields={areaFields} values={values} required={requireAnyOn} />
                </div>
              );
            }
            // Furnishing items: one dense block of tiles instead of a tall column of counters.
            if (field.tile) {
              if (visibleFields[i - 1]?.tile) return null;
              const run: typeof visibleFields = [];
              for (let j = i; j < visibleFields.length && visibleFields[j].tile; j++) run.push(visibleFields[j]);
              return (
                <div key={`tiles:${field.id}`} className={cn(section.mobileColumns === 2 ? "col-span-2" : "sm:col-span-2", "min-w-0")}>
                  <p className="mb-2.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Items included <span className="font-normal text-slate-400">(optional)</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {run.map((f) => (
                      <div key={f.id} id={`field-container-${f.id}`} className={cn("min-w-0 rounded-xl", missingIds.has(f.id) && missingRing)}>
                        <FieldRenderer field={f} values={values} />
                        {missingIds.has(f.id) && <RequiredNote id={f.id} />}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
            return (
            <div
              key={`${field.id}:${i}`}
              id={`field-container-${field.id}`}
              className={cn(
                (field.fullRow || FULL_WIDTH_TYPES.has(field.type)) && !field.halfWidth
                  ? section.mobileColumns === 2
                    ? "col-span-2"
                    : "sm:col-span-2"
                  : // A switch row (label + switch) or a box with a unit dropdown is too cramped at half width on a phone.
                    (field.type === "toggle" || field.type === "measure") && section.mobileColumns === 2
                    ? "col-span-2 sm:col-span-1"
                    : undefined,
                // A checkbox right after a half-width price sits beside it, level with the input
                // (below the label), and stays put when the amount in words appears.
                besidePrice(i) && "min-[350px]:mt-[25px] min-[350px]:self-start",
                // A long price label runs on above the checkbox instead of wrapping and pushing the input down.
                priceRow && field.halfWidth && "[&_label]:whitespace-nowrap",
                priceRow && !field.halfWidth && !besidePrice(i) && "max-sm:min-[350px]:col-span-2",
                "min-w-0 transition-all duration-300 rounded-xl",
                missingIds.has(field.id) && missingRing,
              )}
            >
              {/* "Any one of these" with one box to fill: that box is the required one. */}
              <FieldRenderer field={requireAnyOn && visibleFields.length === 1 ? { ...field, required: true } : field} values={values} />
              {missingIds.has(field.id) && <RequiredNote id={field.id} />}
            </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** "Required" under a missing field, unless the field already shows its own error message. */
function RequiredNote({ id }: { id: string }) {
  const { formState } = useFormContext();
  if (get(formState.errors, id)?.message) return null;
  return (
    <p className={cn(errorText, "mt-1.5 flex items-center gap-1 px-1 text-sm")}>
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> Required
    </p>
  );
}

/** One tab per field (amenity groups): keeps a long list of chip groups to one screen on mobile and desktop. */
function TabbedFields({
  fields,
  values,
  tab,
  onTab,
}: {
  fields: SectionConfig["fields"];
  values: FormValues;
  tab: number;
  onTab: (i: number) => void;
}) {
  const picked = (f: SectionConfig["fields"][number]) => {
    const v = get(values, f.id);
    if (!Array.isArray(v) || !f.options) return 0;
    const own = new Set(f.options.map((o) => o.value));
    return v.filter((x) => own.has(x)).length;
  };
  const active = fields[tab];
  const countryCode = (values as { location?: { countryCode?: string } }).location?.countryCode;
  return (
    <div className="mt-4">
      <div
        role="tablist"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
      >
        {fields.map((f, i) => {
          const n = picked(f);
          const on = i === tab;
          return (
            <button
              key={`${f.id}:${f.label}`}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onTab(i)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-semibold transition",
                on
                  ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
              )}
            >
              {localText(f.label, countryCode)}
              {n > 0 && (
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1 text-xs leading-5",
                    on ? "bg-rose-500 text-white" : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
                  )}
                >
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {active && (
        // The tab already names the group, so the field's own label row is hidden.
        <div role="tabpanel" className="mt-2 min-w-0 [&>div>div:first-child]:hidden">
          <FieldRenderer field={active} values={values} />
        </div>
      )}
    </div>
  );
}
