"use client";

import React, { useId } from "react";
import { formatIndianNumber } from "@/lib/format";

export interface SliderProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label?: string;
  unit?: string;
  prefix?: string;
  formatIndian?: boolean;
  helperText?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  unit,
  prefix,
  formatIndian = false,
  helperText,
  disabled = false,
  id,
  className = "",
}: SliderProps) {
  const autoId = useId();
  const sliderId = id ?? autoId;
  const numberId = `${sliderId}-num`;

  const safeValue = Math.min(Math.max(value, min), max);
  const percent = max > min ? ((safeValue - min) / (max - min)) * 100 : 0;

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^0-9]/g, "");
    if (!cleaned) {
      onChange(min);
      return;
    }
    const parsed = Number.parseInt(cleaned, 10);
    if (!Number.isFinite(parsed)) return;
    onChange(Math.min(Math.max(parsed, min), max));
  };

  return (
    <div className={className}>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        {label ? (
          <label
            htmlFor={sliderId}
            className="text-[13px] font-medium text-ink-secondary"
          >
            {label}
          </label>
        ) : (
          <span />
        )}
        <div
          className={[
            "flex min-h-[40px] items-center rounded-[10px] border bg-white px-2.5",
            disabled
              ? "border-line bg-[#F1F3F7]"
              : "border-line focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
          ].join(" ")}
        >
          {prefix ? (
            <span className="mr-1 text-[13px] font-semibold text-ink-secondary">
              {prefix}
            </span>
          ) : null}
          <input
            id={numberId}
            type="text"
            inputMode="numeric"
            aria-label={label ? `${label} number value` : "Slider value"}
            disabled={disabled}
            value={formatIndian ? formatIndianNumber(safeValue) : String(safeValue)}
            onChange={handleNumberChange}
            className="w-[74px] bg-transparent text-right text-[14px] font-semibold tabular-nums text-ink focus:outline-none disabled:cursor-not-allowed disabled:text-ink-muted"
          />
          {unit ? (
            <span className="ml-1 text-[12px] font-medium text-ink-muted">
              {unit}
            </span>
          ) : null}
        </div>
      </div>

      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="pakka-slider"
        style={{
          background: `linear-gradient(to right, #00A67E 0%, #00A67E ${percent}%, #E2E6F0 ${percent}%, #E2E6F0 100%)`,
        }}
      />

      <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-ink-muted tabular-nums">
        <span>
          {prefix ?? ""}
          {formatIndian ? formatIndianNumber(min) : min}
          {unit ? ` ${unit}` : ""}
        </span>
        <span>
          {prefix ?? ""}
          {formatIndian ? formatIndianNumber(max) : max}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>

      {helperText ? (
        <p className="mt-1 text-[12px] text-ink-muted">{helperText}</p>
      ) : null}
    </div>
  );
}
