"use client";

import * as React from "react";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "min" | "max"> & {
  value: number | null | undefined;
  /** Called on every edit: `null` while the box is empty. */
  onValueChange: (value: number | null) => void;
  min?: number;
  max?: number;
  /** Whole numbers only (no decimal point). Default true. */
  integer?: boolean;
  /** Value to put back on blur when the box is left empty (e.g. 1 guest). Omit to allow empty. */
  emptyValue?: number;
};

/**
 * Number box for the whole portal: a plain text input with the numeric keypad, so there are no
 * spinner arrows, scrolling the page never changes it, and clearing it leaves it empty (not 0).
 * min / max are applied when the field loses focus, so typing "1" on the way to "15" is fine.
 */
export const NumberInput = React.forwardRef<HTMLInputElement, Props>(function NumberInput(
  { value, onValueChange, min, max, integer = true, emptyValue, onBlur, onFocus, inputMode, ...rest },
  ref,
) {
  const [text, setText] = React.useState(value == null ? "" : String(value));
  const focused = React.useRef(false);

  // Follow outside changes (reset, loaded data) unless the person is typing in it.
  React.useEffect(() => {
    if (!focused.current) setText(value == null ? "" : String(value));
  }, [value]);

  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));

  return (
    <input
      ref={ref}
      {...rest}
      type="text"
      inputMode={inputMode ?? (integer ? "numeric" : "decimal")}
      value={text}
      onFocus={(e) => {
        focused.current = true;
        onFocus?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(integer ? /[^\d]/g : /[^\d.]/g, "");
        const cleaned = integer ? raw : raw.replace(/(\..*)\./g, "$1"); // one decimal point
        setText(cleaned);
        if (cleaned === "" || cleaned === ".") onValueChange(null);
        else onValueChange(Number(cleaned));
      }}
      onBlur={(e) => {
        focused.current = false;
        const n = text === "" || text === "." ? null : Number(text);
        const next = n == null ? (emptyValue ?? null) : clamp(n);
        setText(next == null ? "" : String(next));
        if (next !== n) onValueChange(next);
        onBlur?.(e);
      }}
    />
  );
});
