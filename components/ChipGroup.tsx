"use client";

import React from "react";

export interface ChipOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface ChipGroupBaseProps<T extends string> {
  options: ChipOption<T>[];
  label?: string;
  ariaLabel?: string;
  className?: string;
}

export interface SingleChipGroupProps<T extends string>
  extends ChipGroupBaseProps<T> {
  multiple?: false;
  value: T;
  onChange: (value: T) => void;
}

export interface MultiChipGroupProps<T extends string>
  extends ChipGroupBaseProps<T> {
  multiple: true;
  value: T[];
  onChange: (value: T[]) => void;
}

export type ChipGroupProps<T extends string = string> =
  | SingleChipGroupProps<T>
  | MultiChipGroupProps<T>;

export function ChipGroup<T extends string = string>(props: ChipGroupProps<T>) {
  const { options, label, ariaLabel, className = "" } = props;

  const isSelected = (val: T) =>
    props.multiple ? props.value.includes(val) : props.value === val;

  const handleSelect = (val: T) => {
    if (props.multiple) {
      const exists = props.value.includes(val);
      const next = exists
        ? props.value.filter((item) => item !== val)
        : [...props.value, val];
      props.onChange(next);
    } else {
      props.onChange(val);
    }
  };

  return (
    <div className={className}>
      {label ? (
        <p className="mb-2 text-[13px] font-medium text-ink-secondary">
          {label}
        </p>
      ) : null}
      <div
        role={props.multiple ? "group" : "radiogroup"}
        aria-label={ariaLabel ?? label ?? "Options"}
        className="flex flex-wrap gap-2"
      >
        {options.map((opt) => {
          const active = isSelected(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              role={props.multiple ? "checkbox" : "radio"}
              aria-checked={active}
              disabled={opt.disabled}
              onClick={() => handleSelect(opt.value)}
              className={[
                "inline-flex min-h-[40px] items-center justify-center rounded-pill border px-3.5 py-2 text-[13px] font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                opt.disabled
                  ? "cursor-not-allowed border-line bg-[#F1F3F7] text-ink-muted"
                  : active
                    ? "border-primary bg-primary-light text-primary-dark"
                    : "border-line bg-white text-ink-secondary hover:border-primary/40 hover:text-ink",
              ].join(" ")}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
