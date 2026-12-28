// Config-driven property-listing form engine — schema types.
//
// Field `id`s are dotted paths into the nested `PropertyListingFormValues`
// tree (e.g. "details.carpetArea", "amenities.furnishing"). React-Hook-Form
// registers dotted names natively, and `getValue` in ./conditions resolves
// them for visibility checks.

export type Primitive = string | number | boolean | null | undefined;

export type Condition =
  | { field: string; equals: Primitive }
  | { field: string; notEquals: Primitive }
  | { field: string; in: Primitive[] }
  | { field: string; gt: number }
  | { field: string; gte: number }
  | { field: string; lt: number }
  | { field: string; lte: number }
  | { field: string; exists: boolean }
  | { and: Condition[] }
  | { or: Condition[] }
  | { not: Condition }
  | { preset: string };

// Loose by design: the engine walks arbitrary nested form trees (both the
// generic Record shape and the typed PropertyListingFormValues).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FormValues = Record<string, any>;

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "month-year"
  | "counter"
  | "select"
  | "radio"
  | "chip-radio"
  | "chip-multi"
  | "chip-add"
  /** Chips that each switch their own yes/no field (option value = that field's path); the field id itself is not stored. */
  | "chip-flags"
  | "toggle"
  | "checkbox"
  | "measure"
  | "dimension"
  | "price"
  | "media"
  | "brokerage"
  | "coworking-plans";

export type Option = {
  value: string | number | boolean;
  label: string;
  icon?: string;
  visibleWhen?: Condition;
  disabledIf?: Condition;
  /** chip-radio: options sharing a group are shown under that heading. */
  group?: string;
  /** chip-radio: other fields set along with this option (e.g. a property type sets its category). */
  sets?: Record<string, string>;
};

export type FieldConfig = {
  id: string;
  label: string;
  type: FieldType;
  rows?: number;
  placeholder?: string;
  helpText?: string;
  required?: boolean;
  /** text: what a filled-in answer must look like. */
  pattern?: { value: RegExp; message: string };
  requiredWhen?: Condition;
  visibleWhen?: Condition;
  disabledIf?: Condition;
  options?: Option[];
  /** chip-multi: pick at most one of this field's options (others in the shared array are kept). */
  exclusive?: boolean;
  /** Optional, but shown beside the required fields of its section (e.g. balconies next to bathrooms). */
  upFront?: boolean;
  /** Optional field of an otherwise required section (e.g. plot length under area): asked with the optional details. */
  later?: boolean;
  /** Don't print "(Optional)" next to the label (the section already says it is optional). */
  hideOptionalTag?: boolean;
  /** Counter shown as a small tile in a dense grid (furnishing items); consecutive ones share one block. */
  tile?: boolean;
  /** Counter shown as one-tap number chips; the last one means "this many or more" (e.g. [1,2,3,4,5] → 5+). */
  pills?: number[];
  min?: number;
  max?: number;
  step?: number;
  /** measure/dimension/price: the sibling path holding the unit value. */
  unitField?: string;
  /** measure/dimension: options for the unit dropdown (defaults to area units). */
  unitOptions?: Option[];
  /** price: sibling path for the derived per-unit-area amount. */
  perUnitField?: string;
  /** scoring weight; defaults to 2 for required, 1 for optional. */
  weight?: number;
  /**
   * Stable name for country settings ("field=<key>") when several fields share one id
   * (e.g. the amenity groups all write amenities.amenityIds). Defaults to the id.
   */
  key?: string;
  /** clear the value when `visibleWhen` becomes false. Default true. */
  resetOnHide?: boolean;
  /** chip-flags: also set this yes/no field to whether any chip is on (e.g. parkingAvailable). */
  anyFlagPath?: string;
  /** chip-flags: store 1 / 0 instead of true / false (e.g. furnishing counts). */
  numericFlags?: boolean;
  /** Take half the row on desktop even if the type is normally full width (e.g. price + "negotiable" side by side). */
  halfWidth?: boolean;
  /** Always take the whole row, so the pair after it (floor + total floors) stays together. */
  fullRow?: boolean;
  /** Shorter label on phones, for a checkbox that shares its row with a price. */
  shortLabel?: string;
  /** chip-add: label shown on the add pill ("Pooja Room" -> "+ Pooja Room"). */
  meta?: Record<string, unknown>;
};

export type SectionConfig = {
  id: string;
  title?: string;
  description?: string;
  /** Render regular fields in two columns on mobile; full-width field types still span both columns. */
  mobileColumns?: 2;
  /** "tabs": one tab per field (e.g. amenity groups), only the open tab's field is shown. */
  layout?: "tabs";
  /** small red hint under the title, e.g. "At least one area is mandatory". */
  requiredHint?: string;
  /** At least one of the section's visible fields must be filled (e.g. any one area); a condition limits when. */
  requireAny?: boolean | Condition;
  visibleWhen?: Condition;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  /** "more": optional, nothing in it is required. ./layout.ts decides where each of its fields is shown. */
  group?: "more";
  /** Required questions, rendered after the location block. */
  afterLocation?: boolean;
  fields: FieldConfig[];
};

export type StepConfig = {
  id: string;
  label: string;
  /** heading shown above the step body. */
  title?: string;
  caption?: string;
  description?: string;
  /** "config" renders `sections`; "custom" delegates to a bespoke component. */
  kind?: "config" | "custom";
  /** Bespoke block: the whole body for "custom" steps, or shown after the sections of a "config" step. */
  component?: "location";
  sections?: SectionConfig[];
};
