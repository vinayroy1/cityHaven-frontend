"use client";

import { NumberInput } from "@/components/ui/number-input";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import React from "react";
import { AlertTriangle, Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Controller, get, useFormContext, useWatch } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/components/ui/utils";
import { evaluateCondition } from "@/features/propertyListing/formConfig/conditions";
import { areaUnitOptions, monthOptions } from "@/features/propertyListing/formConfig/options";
import { isFieldShown, localizeField } from "@/features/propertyListing/formConfig/terms";
import type { FieldConfig, FormValues, Option } from "@/features/propertyListing/formConfig/types";
import { suggestDescription, suggestTitle } from "@/features/propertyListing/formConfig/derive";
import type { PropertyListingFormValues } from "@/types/propertyListing.types";
import type { FieldPath } from "react-hook-form";
import { chip as chipCls, fieldLabel, inputBase } from "../theme";

// Property form: help and error text one step larger than the shared theme (12px read too small here).
const helpCls = "text-[13px] leading-snug text-slate-500 dark:text-slate-400";
const errorText = "text-sm font-medium text-rose-600 dark:text-rose-400";
import { amountToWords } from "./numberToWords";
import { getCountry } from "@/config/countries";
import { formatMoney } from "@/lib/money";
import dynamic from "next/dynamic";
import { CURRENCY_TOKEN, currencyLabel } from "@/features/propertyListing/formConfig/labels";

// Fields that only appear on later steps (photos, brokerage, co-working plans): their code loads
// when the step opens, not with the first screen of the form.
const fieldLoading = () => <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />;
const MediaField = dynamic(() => import("./MediaField").then((m) => m.MediaField), { ssr: false, loading: fieldLoading });
const BrokerageField = dynamic(() => import("./BrokerageField").then((m) => m.BrokerageField), { ssr: false, loading: fieldLoading });
const CoworkingPlansField = dynamic(() => import("./CoworkingPlansField").then((m) => m.CoworkingPlansField), { ssr: false, loading: fieldLoading });

type Props = { field: FieldConfig; values: FormValues };

/** Number, text and date boxes: same height and look as the dropdowns beside them. */
const numberBoxCls = cn(inputBase, "min-w-0 text-base shadow-2xs md:text-sm");


/** Mobile: two compact chips per row with readable 13px text; long labels wrap to two lines. */
const chipGrid = (_options: unknown[]) => "grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:gap-2";
const compactChip =
  "min-h-11 w-full justify-start px-3 py-2 text-left text-sm leading-tight sm:min-h-0 sm:w-auto sm:px-4 sm:py-2";

const Labelled = ({
  label,
  htmlFor,
  required,
  error,
  helpText,
  hideOptionalTag,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  helpText?: string;
  hideOptionalTag?: boolean;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={htmlFor} className={fieldLabel}>
        {label}
        {required ? (
          <span className="ml-0.5 text-rose-500" aria-label="required">*</span>
        ) : hideOptionalTag ? null : (
          <span className="ml-1.5 text-xs font-normal text-slate-400 dark:text-slate-500">
            (Optional)
          </span>
        )}
      </label>
    </div>
    {children}
    {error ? (
      <p className="flex items-center gap-1 text-sm font-semibold text-rose-600 dark:text-rose-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {error}
      </p>
    ) : helpText ? (
      <p className={helpCls}>{helpText}</p>
    ) : null}
  </div>
);

const Chip = ({
  active,
  disabled,
  onClick,
  children,
  className,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={cn(chipCls.base, active ? chipCls.active : chipCls.idle, disabled && chipCls.disabled, className)}
  >
    <span className="min-w-0 flex-1">{children}</span>
    <span
      aria-hidden
      className={cn(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition",
        active ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 dark:border-slate-600",
      )}
    >
      {active && <Check className="h-3 w-3" strokeWidth={3} />}
    </span>
  </button>
);

export function FieldRenderer({ field: rawField, values }: Props) {
  const form = useFormContext();
  // Labels in the form config say "({currency})": show the listing country's currency.
  const country = getCountry((values as any)?.location?.countryCode);
  // …and the listing country's wording (Bed / House / Warehouse outside India; India reads as written).
  const savedValue = get(values, rawField.id);
  const localized = React.useMemo(
    () => localizeField(rawField, country.code, savedValue),
    [rawField, country.code, savedValue],
  );
  const field = localized.label?.includes(CURRENCY_TOKEN)
    ? { ...localized, label: currencyLabel(localized.label, country.code) }
    : localized;

  // A single-choice answer whose option is no longer offered (e.g. "Co-working operator" after
  // switching to a shop) is cleared, so the form never saves a choice the poster can't see.
  const chosen = field.type === "chip-radio" ? get(values, field.id) : undefined;
  const chosenIsOffered =
    chosen === undefined ||
    chosen === null ||
    chosen === "" ||
    !evaluateCondition(values, field.visibleWhen) ||
    (field.options ?? []).some(
      (o) => evaluateCondition(values, o.visibleWhen) && String(o.value).toUpperCase() === String(chosen).toUpperCase(),
    );
  React.useEffect(() => {
    if (!chosenIsOffered) form.setValue(field.id, "", { shouldDirty: true });
  }, [chosenIsOffered, field.id, form]);

  if (!isFieldShown(field, values)) return null;

  const options = (field.options ?? []).filter((o) => evaluateCondition(values, o.visibleWhen));
  const disabled = field.disabledIf ? evaluateCondition(values, field.disabledIf) : false;
  const required =
    field.required || (field.requiredWhen ? evaluateCondition(values, field.requiredWhen) : false);
  const rules =
    required || field.pattern
      ? { ...(required ? { required: `${field.label} is required` } : {}), ...(field.pattern ? { pattern: field.pattern } : {}) }
      : undefined;
  const error = get(form.formState.errors, field.id)?.message as string | undefined;

  const optDisabled = (o: Option) => (o.disabledIf ? evaluateCondition(values, o.disabledIf) : false);

  switch (field.type) {
    case "text":
    case "number":
    case "date":
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => (
            <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
              {field.type === "number" ? (
                <NumberInput
                  integer={false}
                  className={numberBoxCls}
                  placeholder={field.placeholder ?? `Enter ${field.label.replace(` (${country.currencySymbol})`, "").toLowerCase()}`}
                  disabled={disabled}
                  min={field.min}
                  max={field.max}
                  value={rhf.value}
                  onValueChange={(n) => rhf.onChange(n)}
                  onBlur={rhf.onBlur}
                />
              ) : (
              <Input
                type={field.type === "date" ? "date" : "text"}
                // Dates also sit two in a row on phones: keep the calendar icon inside the box.
                className={cn(numberBoxCls, field.type === "date" && "relative px-2.5 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-2")}
                placeholder={field.placeholder}
                disabled={disabled}
                min={field.min}
                max={field.max}
                value={rhf.value === undefined || rhf.value === null ? "" : String(rhf.value)}
                onChange={(e) => rhf.onChange(e.target.value)}
                onBlur={rhf.onBlur}
              />
              )}
            </Labelled>
          )}
        />
      );

    case "textarea": {
      const isTitle = field.id === "meta.title";
      const isDesc = field.id === "meta.description";
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className={fieldLabel}>
                  {field.label}
                  {required ? (
                    <span className="ml-0.5 text-rose-500" aria-label="required">*</span>
                  ) : (
                    <span className="ml-1.5 text-xs font-normal text-slate-400 dark:text-slate-500">
                      (Optional)
                    </span>
                  )}
                </label>
                {isTitle && (
                  <button
                    type="button"
                    onClick={() => {
                      const autoTitle = suggestTitle(values as PropertyListingFormValues);
                      if (autoTitle) {
                        rhf.onChange(autoTitle);
                        toast.success("Suggested title generated from your property details!");
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Suggest Title
                  </button>
                )}
                {isDesc && (
                  <button
                    type="button"
                    onClick={() => {
                      const aiDesc = suggestDescription(values as PropertyListingFormValues);
                      rhf.onChange(aiDesc);
                      toast.success("AI Description generated based on your property details!");
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Auto-Generate with AI
                  </button>
                )}
              </div>
              <Textarea
                placeholder={field.placeholder}
                disabled={disabled}
                rows={field.rows ?? (isTitle ? 2 : 4)}
                className={cn(
                  "resize-y transition-colors",
                  isTitle && "min-h-[58px] font-medium leading-relaxed rounded-xl text-slate-900 dark:text-white"
                )}
                value={rhf.value ?? ""}
                onChange={(e) => rhf.onChange(e.target.value)}
                onBlur={rhf.onBlur}
              />
              {error ? <p className={errorText}>{error}</p> : field.helpText ? <p className={helpCls}>{field.helpText}</p> : null}
            </div>
          )}
        />
      );
    }

    case "select":
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => (
            <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
              <Select
                value={rhf.value ? String(rhf.value) : ""}
                onValueChange={rhf.onChange}
                disabled={disabled}
              >
                {/* Same look as the site's directory filters (common/FilterSelect). */}
                <SelectTrigger
                  className={cn(
                    "h-11 w-full min-w-0 rounded-xl border-slate-200 bg-white px-3 text-sm font-normal shadow-2xs transition hover:border-slate-300 focus-visible:border-rose-500 focus-visible:ring-rose-100 data-[size=default]:h-11 dark:border-slate-700 dark:bg-slate-900",
                    rhf.value ? "border-emerald-300 text-slate-900 dark:border-emerald-900/60 dark:text-slate-100" : "text-slate-500",
                  )}
                >
                  <SelectValue placeholder={field.placeholder ?? `Choose ${field.label.toLowerCase()}`}>
                    {options.find((o) => String(o.value) === String(rhf.value ?? ""))?.label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-72 rounded-xl border-slate-200 p-1 dark:border-slate-700">
                  {options.map((o) => (
                    <SelectItem
                      key={String(o.value)}
                      value={String(o.value)}
                      disabled={optDisabled(o)}
                      className="rounded-lg py-2 text-sm text-slate-800 focus:bg-rose-50 focus:text-rose-700 dark:text-slate-200 dark:focus:bg-rose-950/40"
                    >
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Labelled>
          )}
        />
      );

    case "radio":
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => (
            <div className="space-y-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <p className={cn(fieldLabel, "min-w-0 text-sm leading-tight")}>{field.label}</p>
                {required && (
                  <span className="shrink-0 text-rose-500" aria-label="required">*</span>
                )}
              </div>
              <div className={chipGrid(options)}>
                {options.map((o) => {
                  const active = String(rhf.value ?? "") === String(o.value);
                  return (
                    <Chip key={String(o.value)} active={active} disabled={disabled || optDisabled(o)} onClick={() => rhf.onChange(o.value)} className={compactChip}>
                      {o.label}
                    </Chip>
                  );
                })}
              </div>
              {error ? <p className={errorText}>{error}</p> : field.helpText ? <p className={helpCls}>{field.helpText}</p> : null}
            </div>
          )}
        />
      );

    case "chip-radio": {
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => (
            <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
              {(options.some((o) => o.group) ? groupOptions(options) : [{ group: "", items: options }]).map(({ group, items }, gi) => (
              <div key={group || "all"} className={cn(group && gi > 0 && "mt-5 border-t border-slate-100 pt-4 dark:border-slate-800")}>
              {group && <p className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{group}</p>}
              <div
                className={chipGrid(items)}
              >
                {items.map((o) => {
                  const active = String(rhf.value ?? "") === String(o.value);
                  return (
                    <Chip
                      key={String(o.value)}
                      active={active}
                      disabled={disabled || optDisabled(o)}
                      // radio semantics: switch selection, never clear on re-click
                      // (unless the field is optional, where clearing is allowed)
                      onClick={() => {
                        const nextVal = active && !required && !field.requiredWhen ? "" : o.value;
                        // Set linked fields first (same render), so watchers see the pair change together.
                        if (o.sets && nextVal !== "") {
                          for (const [path, val] of Object.entries(o.sets)) {
                            if (form.getValues(path as FieldPath<PropertyListingFormValues>) !== val) {
                              form.setValue(path as FieldPath<PropertyListingFormValues>, val as never, { shouldDirty: true });
                            }
                          }
                        }
                        rhf.onChange(nextVal);
                        if (field.id === "context.resCom" && nextVal !== rhf.value) {
                          form.setValue("context.propertySubTypeSlug", "", { shouldDirty: true });
                          form.setValue("context.propertySubCategorySlug", "", { shouldDirty: true });
                          form.setValue("context.locatedInsideSlug", "", { shouldDirty: true });
                          form.clearErrors(["context.propertySubTypeSlug", "context.propertySubCategorySlug", "context.locatedInsideSlug"]);
                        } else if (field.id === "context.listingType" && nextVal !== rhf.value) {
                          if (nextVal === "PG" || rhf.value === "PG") {
                            form.setValue("context.propertySubTypeSlug", "", { shouldDirty: true });
                            form.clearErrors(["context.propertySubTypeSlug"]);
                            if (nextVal === "PG") {
                              form.setValue("details.bedrooms", undefined, { shouldDirty: true });
                              form.setValue("details.balconies", undefined, { shouldDirty: true });
                            }
                          }
                        } else if (field.id === "context.propertySubTypeSlug" && nextVal !== rhf.value) {
                          if (!["office", "retail"].includes(String(nextVal))) {
                            form.setValue("context.propertySubCategorySlug", "", { shouldDirty: true });
                            form.setValue("context.locatedInsideSlug", "", { shouldDirty: true });
                            form.clearErrors(["context.propertySubCategorySlug", "context.locatedInsideSlug"]);
                          }
                        }
                      }}
                      className={compactChip}
                    >
                      {o.label}
                    </Chip>
                  );
                })}
              </div>
              </div>
              ))}
            </Labelled>
          )}
        />
      );
    }

    case "chip-multi":
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => {
            const arr: (string | number)[] = Array.isArray(rhf.value) ? rhf.value : [];
            return (
              <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
                <div className={chipGrid(options)}>
                  {options.map((o) => {
                    const active = arr.includes(o.value as string | number);
                    return (
                      <Chip
                        key={String(o.value)}
                        active={active}
                        disabled={disabled || optDisabled(o)}
                        onClick={() => {
                          if (active) return rhf.onChange(arr.filter((v) => v !== o.value));
                          // Several groups can share one array (amenities): an exclusive group
                          // replaces only its own earlier pick.
                          const own = new Set(options.map((x) => x.value));
                          const kept = field.exclusive ? arr.filter((v) => !own.has(v)) : arr;
                          rhf.onChange([...kept, o.value as string | number]);
                        }}
                        className={compactChip}
                      >
                        {o.label}
                      </Chip>
                    );
                  })}
                </div>
              </Labelled>
            );
          }}
        />
      );

    case "chip-add":
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => {
            const rec: Record<string, boolean> =
              rhf.value && typeof rhf.value === "object" ? rhf.value : {};
            return (
              <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
                <div className={chipGrid(options)}>
                  {options.map((o) => {
                    const key = String(o.value);
                    const active = !!rec[key];
                    return (
                      <Chip
                        key={key}
                        active={active}
                        disabled={disabled || optDisabled(o)}
                        onClick={() => rhf.onChange({ ...rec, [key]: !active })}
                        className={compactChip}
                      >
                        {active ? o.label : `+ ${o.label}`}
                      </Chip>
                    );
                  })}
                </div>
              </Labelled>
            );
          }}
        />
      );

    case "chip-flags":
      // Each chip is its own yes/no field (option value = field path); tapping toggles it.
      return (
        <Labelled label={field.label} required={false} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
          <div className={chipGrid(options)}>
            {options.map((o) => {
              const path = String(o.value);
              const raw = get(values, path);
              const active = field.numericFlags ? Number(raw) > 0 : raw === true;
              return (
                <Chip
                  key={path}
                  active={active}
                  disabled={disabled || optDisabled(o)}
                  onClick={() => {
                    form.setValue(path, field.numericFlags ? (active ? 0 : 1) : !active, { shouldDirty: true });
                    if (field.anyFlagPath) {
                      const anyOn = options.some((x) => (String(x.value) === path ? !active : get(form.getValues(), String(x.value)) === true));
                      form.setValue(field.anyFlagPath, anyOn, { shouldDirty: true });
                    }
                  }}
                  className={compactChip}
                >
                  {o.label}
                </Chip>
              );
            })}
          </div>
        </Labelled>
      );

    case "toggle":
      return (
        <Controller
          name={field.id}
          control={form.control}
          render={({ field: rhf }) => (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-3.5 py-3 transition hover:border-slate-300">
              <div>
                <p className={fieldLabel}>{field.label}</p>
                {field.helpText && <p className={helpCls}>{field.helpText}</p>}
              </div>
              <Switch checked={!!rhf.value} onCheckedChange={rhf.onChange} disabled={disabled} />
            </div>
          )}
        />
      );

    case "checkbox":
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-medium text-slate-800 transition hover:border-slate-300">
              <Checkbox
                checked={!!rhf.value}
                // A tick that is required counts as unanswered again when it is taken off.
                onCheckedChange={(on) => rhf.onChange(required && on !== true ? "" : on)}
                disabled={disabled}
              />
              {field.shortLabel ? (
                <>
                  <span className="sm:hidden">{field.shortLabel}</span>
                  <span className="hidden sm:inline">{field.label}</span>
                </>
              ) : (
                field.label
              )}
            </label>
          )}
        />
      );

    case "counter":
      return (
        <Controller
          name={field.id}
          control={form.control}
          rules={rules}
          render={({ field: rhf }) => {
            const val = Number(rhf.value) || 0;
            const min = field.min ?? 0;
            const max = field.max ?? 99;
            const step = field.step ?? 1;
            if (field.pills) {
              const pills = field.pills;
              const last = pills[pills.length - 1];
              const has = rhf.value !== undefined && rhf.value !== null && rhf.value !== "";
              return (
                <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    {pills.map((n) => {
                      // An older listing may hold more than the last chip: it lights the "+" chip.
                      const active = has && (n === last ? val >= n : val === n);
                      return (
                        <Chip
                          key={n}
                          active={active}
                          disabled={disabled}
                          onClick={() => rhf.onChange(active && !required ? null : n)}
                          className="min-w-11 justify-center px-3 sm:min-w-12"
                        >
                          {n === last && last < max ? `${n}+` : n}
                        </Chip>
                      );
                    })}
                  </div>
                </Labelled>
              );
            }
            if (field.tile) {
              const btn =
                "flex h-8 w-7 shrink-0 items-center justify-center rounded-full text-lg sm:w-8 leading-none text-slate-600 transition hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800";
              return (
                <div
                  className={cn(
                    "flex h-12 items-center justify-between gap-1 rounded-xl border pl-3 pr-0.5 transition sm:gap-1.5 sm:pl-3.5 sm:pr-1",
                    val > 0
                      ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30"
                      : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900",
                  )}
                >
                  <span className="min-w-0 break-words text-sm font-medium leading-tight text-slate-800 line-clamp-2 dark:text-slate-200">
                    {field.label}
                  </span>
                  <div className="flex shrink-0 items-center">
                    <button type="button" aria-label={`Fewer ${field.label}`} className={btn} disabled={disabled || val <= min} onClick={() => rhf.onChange(Math.max(min, val - step))}>
                      −
                    </button>
                    <span className="w-5 text-center text-base font-semibold tabular-nums sm:w-6 text-slate-900 dark:text-white">{val}</span>
                    <button type="button" aria-label={`More ${field.label}`} className={btn} disabled={disabled || val >= max} onClick={() => rhf.onChange(Math.min(max, val + step))}>
                      +
                    </button>
                  </div>
                </div>
              );
            }
            return (
              <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
                <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1">
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none text-slate-600 transition hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
                    disabled={disabled || val <= min}
                    onClick={() => rhf.onChange(Math.max(min, val - step))}
                  >
                    −
                  </button>
                  <span className="min-w-[2.5ch] text-center text-sm font-semibold text-slate-900">{val}</span>
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none text-slate-600 transition hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
                    disabled={disabled || val >= max}
                    onClick={() => rhf.onChange(Math.min(max, val + step))}
                  >
                    +
                  </button>
                </div>
              </Labelled>
            );
          }}
        />
      );

    case "measure": {
      const unitField = field.unitField!;
      const unitOptions = field.unitOptions ?? areaUnitOptions;
      return (
        <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
          <div className="flex h-11 rounded-xl border border-slate-200 transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-200 dark:border-slate-700">
            <Controller
              name={field.id}
              control={form.control}
              rules={rules}
              render={({ field: rhf }) => (
                <NumberInput integer={false}
                  placeholder={field.placeholder ?? field.label}
                  disabled={disabled}
                  className="w-full bg-transparent px-3 py-2 text-sm outline-none disabled:opacity-50"
                  value={rhf.value}
                  onValueChange={(n) => rhf.onChange(n)}
                  onBlur={rhf.onBlur}
                />
              )}
            />
            <Controller
              name={unitField}
              control={form.control}
              render={({ field: rhf }) => (
                <SearchableSelect
                  aria-label={`${field.label} unit`}
                  disabled={disabled}
                  value={rhf.value ? String(rhf.value) : String(unitOptions[0]?.value ?? "")}
                  onChange={(v) => v && rhf.onChange(v)}
                  options={unitOptions.map((o) => ({ value: String(o.value), label: o.label }))}
                  clearable={false}
                  className="w-auto shrink-0"
                  triggerClassName="h-full gap-2 rounded-none rounded-r-xl border-0 border-l border-slate-200 bg-slate-50 focus:ring-0 dark:border-slate-700 dark:bg-slate-800"
                  menuClassName="left-auto min-w-40"
                />
              )}
            />
          </div>
        </Labelled>
      );
    }

    case "dimension": {
      // value stored as { length, breadth } at field.id
      return (
        <Controller
          name={field.id}
          control={form.control}
          render={({ field: rhf }) => {
            const v: { length?: number | null; breadth?: number | null } =
              rhf.value && typeof rhf.value === "object" ? rhf.value : {};
            return (
              <Labelled label={field.label} required={required} error={error} helpText={field.helpText} hideOptionalTag={field.hideOptionalTag}>
                <div className="flex items-center gap-2">
                  <NumberInput
                    integer={false}
                    className={numberBoxCls}
                    placeholder="Length"
                    disabled={disabled}
                    value={v.length}
                    onValueChange={(n) => rhf.onChange({ ...v, length: n })}
                  />
                  <span className="text-slate-400">×</span>
                  <NumberInput
                    integer={false}
                    className={numberBoxCls}
                    placeholder="Breadth"
                    disabled={disabled}
                    value={v.breadth}
                    onValueChange={(n) => rhf.onChange({ ...v, breadth: n })}
                  />
                </div>
              </Labelled>
            );
          }}
        />
      );
    }

    case "month-year":
      return (
        <div className="grid grid-cols-2 gap-3">
          <Controller
            name={field.id}
            control={form.control}
            rules={rules}
            render={({ field: rhf }) => (
              <Labelled label={field.label} required={required} error={error}>
                <Input
                  type="text"
                  placeholder="Year (e.g. 2027)"
                  disabled={disabled}
                  value={rhf.value ?? ""}
                  onChange={(e) => rhf.onChange(e.target.value)}
                />
              </Labelled>
            )}
          />
          <Controller
            name={field.unitField ?? `${field.id}Month`}
            control={form.control}
            render={({ field: rhf }) => (
              <Labelled label="Month">
                <Select value={rhf.value ? String(rhf.value) : ""} onValueChange={rhf.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Month" />
                  </SelectTrigger>
                  <SelectContent>
                    {monthOptions.map((o) => (
                      <SelectItem key={String(o.value)} value={String(o.value)}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Labelled>
            )}
          />
        </div>
      );

    case "price":
      return (
        <PriceField
          field={field}
          disabled={disabled}
          required={required}
          error={error}
          countryCode={country.code}
        />
      );

    case "media":
      return <MediaField field={field} />;

    case "brokerage":
      return <BrokerageField field={field} disabled={disabled} />;

    case "coworking-plans":
      return <CoworkingPlansField field={field} disabled={disabled} error={error} />;

    default:
      return null;
  }
}

function PriceField({
  field,
  disabled,
  required,
  error,
  countryCode = "IN",
}: {
  field: FieldConfig;
  disabled: boolean;
  required: boolean;
  error?: string;
  countryCode?: string;
}) {
  const form = useFormContext();
  const amount = useWatch({ control: form.control, name: field.id });
  const country = getCountry(countryCode);
  const amountNum = typeof amount === "number" ? amount : Number(amount);
  // Words use lakh/crore, so only lakh countries get them; others see the grouped figure.
  const words =
    country.bigNumbers === "lakh"
      ? amountToWords(amountNum)
      : amountNum > 0
        ? formatMoney(amountNum, country.code)
        : "";

  return (
    <div className="space-y-2">
      <div className={cn("grid grid-cols-1 gap-3", field.perUnitField && "sm:grid-cols-2")}>
        <Controller
          name={field.id}
          control={form.control}
          rules={required ? { required: `${field.label} is required` } : undefined}
          render={({ field: rhf }) => (
            <Labelled label={field.label} required={required} error={error}>
              <div className="flex h-11 items-center rounded-xl border border-slate-200 px-3 transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-200">
                <span className="text-sm text-slate-500">{country.currencySymbol}</span>
                <NumberInput
                  disabled={disabled}
                  placeholder={
                    field.placeholder ??
                    (field.label?.toLowerCase().includes("rent") ? "Monthly rent" : "Expected price")
                  }
                  className="w-full bg-transparent px-2 py-2 text-sm outline-none"
                  value={rhf.value}
                  onValueChange={(n) => rhf.onChange(n)}
                />
              </div>
            </Labelled>
          )}
        />
        {field.perUnitField && (
          <Controller
            name={field.perUnitField}
            control={form.control}
            render={({ field: rhf }) => (
              <Labelled label="Price per sq.ft.">
                <div className="flex h-11 items-center rounded-xl border border-slate-200 px-3">
                  <span className="text-sm text-slate-500">{country.currencySymbol}</span>
                  <NumberInput
                    disabled={disabled}
                    className="w-full bg-transparent px-2 py-2 text-sm outline-none"
                    value={rhf.value}
                    onValueChange={(n) => rhf.onChange(n)}
                  />
                </div>
              </Labelled>
            )}
          />
        )}
      </div>
      {words && (
        <p className="text-sm font-medium text-slate-500">
          {country.bigNumbers === "lakh" ? `${country.currencySymbol} ${words}` : words}
        </p>
      )}
    </div>
  );
}

/** Options under their group headings, in first-seen order. */
function groupOptions<O extends { group?: string }>(options: O[]): { group: string; items: O[] }[] {
  const out: { group: string; items: O[] }[] = [];
  for (const o of options) {
    const g = o.group ?? "";
    const hit = out.find((x) => x.group === g);
    if (hit) hit.items.push(o);
    else out.push({ group: g, items: [o] });
  }
  return out;
}
