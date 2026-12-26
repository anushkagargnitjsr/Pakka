"use client";

import React, { useId } from "react";
import { formatIndianNumber, parseRupeeInput } from "@/lib/format";

export interface RupeeInputProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  helperText?: string;
  errorText?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function RupeeInput({
  value,
  onChange,
  label,
  helperText,
  errorText,
  placeholder = "0",
  min = 0,
  max = 100000000,
  disabled = false,
  id,
  className = "",
}: RupeeInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const displayValue = value > 0 ? formatIndianNumber(value) : "";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = parseRupeeInput(e.target.value);
    const clamped = Math.min(Math.max(nextRaw, 0), max);
    onChange(clamped);
  };

  const handleBlur = () => {
    if (value < min && value !== 0) {
      onChange(min);
    }
  };

  return (
    <div className={className}>
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
        >
          {label}
        </label>
      ) : null}
      <div
        className={[
          "flex min-h-[48px] items-center rounded-button border bg-white px-3.5 transition-colors",
          disabled
            ? "cursor-not-allowed border-line bg-[#F1F3F7]"
            : errorText
              ? "border-danger focus-within:ring-2 focus-within:ring-danger/20"
              : "border-line focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
        ].join(" ")}
      >
        <span
          className={[
            "mr-2 text-[16px] font-semibold select-none",
            disabled ? "text-ink-muted" : "text-ink-secondary",
          ].join(" ")}
          aria-hidden="true"
        >
          ₹
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          value={displayValue}
          onChange={handleChange}
          onBlur={handleBlur}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={Boolean(errorText)}
          className="w-full bg-transparent text-[16px] font-semibold tabular-nums text-ink placeholder:text-ink-muted/60 focus:outline-none disabled:cursor-not-allowed disabled:text-ink-muted"
        />
      </div>
      {errorText ? (
        <p className="mt-1.5 text-[12px] font-medium text-danger">
          {errorText}
        </p>
      ) : helperText ? (
        <p className="mt-1.5 text-[12px] text-ink-muted">{helperText}</p>
      ) : null}
    </div>
  );
}
