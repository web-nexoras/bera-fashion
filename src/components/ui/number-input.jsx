"use client";

import { forwardRef, useCallback } from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-xl border border-ink-200 bg-white px-3.5 text-sm text-ink-900 shadow-[0_1px_2px_rgba(27,27,35,0.03)] placeholder:text-ink-400 transition-colors hover:border-ink-300 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500";

/**
 * Sanitizes raw keyboard/paste input into a clean numeric string.
 * Strips unwanted leading zeros ("05" -> "5") while preserving "0", "0.", and "0.5".
 */
export function normalizeNumericString(rawValue, { allowDecimal = true, allowNegative = false } = {}) {
  if (rawValue === undefined || rawValue === null) return "";
  let str = String(rawValue).trim();
  if (!str) return "";

  const isNeg = allowNegative && str.startsWith("-");
  str = str.replace(/[^0-9.]/g, "");

  if (!allowDecimal) {
    str = str.replace(/\./g, "");
  } else {
    const firstDot = str.indexOf(".");
    if (firstDot !== -1) {
      str = `${str.slice(0, firstDot + 1)}${str.slice(firstDot + 1).replace(/\./g, "")}`;
      if (str.startsWith(".")) str = `0${str}`;
    }
  }

  if (str.includes(".")) {
    const [intPart, decPart] = str.split(".");
    const cleanInt = intPart.replace(/^0+(?=\d)/, "");
    str = `${cleanInt || "0"}.${decPart}`;
  } else if (str.length > 1) {
    str = str.replace(/^0+(?=\d)/, "");
  }

  return `${isNeg && str ? "-" : ""}${str}`;
}

export function formatInitialNumberValue(value) {
  if (value === undefined || value === null || value === "") return "";
  return String(value);
}

export function toOptionalNumber(rawValue) {
  if (rawValue === undefined || rawValue === null) return undefined;
  const trimmed = String(rawValue).trim();
  if (!trimmed || trimmed === "-" || trimmed === ".") return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

export function toRequiredNumber(rawValue, fallback = Number.NaN) {
  const num = toOptionalNumber(rawValue);
  return num === undefined ? fallback : num;
}

/**
 * Reusable numeric input with empty default, placeholder, string typing state,
 * select-all on focus, leading-zero normalization, no spinner arrows, and wheel guard.
 */
export const NumberInput = forwardRef(function NumberInput(
  {
    value,
    onChange,
    onBlur,
    onFocus,
    onWheel,
    allowDecimal = true,
    allowNegative = false,
    min: _min,
    max: _max,
    placeholder,
    className,
    disabled,
    ...props
  },
  ref,
) {
  const displayValue = value === undefined || value === null ? "" : String(value);
  const resolvedPlaceholder = placeholder ?? (allowDecimal ? "0.00" : "0");

  const handleChange = useCallback(
    (event) => {
      const cleaned = normalizeNumericString(event.target.value, {
        allowDecimal,
        allowNegative,
      });
      onChange?.(cleaned, event);
    },
    [allowDecimal, allowNegative, onChange],
  );

  const handleFocus = useCallback(
    (event) => {
      event.target.select();
      onFocus?.(event);
    },
    [onFocus],
  );

  const handleWheel = useCallback(
    (event) => {
      event.currentTarget.blur();
      onWheel?.(event);
    },
    [onWheel],
  );

  const handleBlur = useCallback(
    (event) => {
      let current = normalizeNumericString(event.target.value, {
        allowDecimal,
        allowNegative,
      });
      if (current.endsWith(".")) {
        current = current.slice(0, -1);
      }
      if (current !== displayValue) {
        onChange?.(current, event);
      }
      onBlur?.(event);
    },
    [allowDecimal, allowNegative, displayValue, onBlur, onChange],
  );

  return (
    <input
      ref={ref}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      autoComplete="off"
      disabled={disabled}
      placeholder={resolvedPlaceholder}
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onWheel={handleWheel}
      onBlur={handleBlur}
      className={cn(
        fieldBase,
        "h-11 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
        className,
      )}
      {...props}
    />
  );
});
