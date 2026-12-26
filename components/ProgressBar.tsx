import React from "react";

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: "primary" | "warning" | "danger";
  size?: "sm" | "md" | "lg";
  label?: string;
  showPercent?: boolean;
  className?: string;
}

const TONE_CLASS = {
  primary: "bg-primary",
  warning: "bg-warning",
  danger: "bg-danger",
};

const SIZE_CLASS = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-3.5",
};

export function ProgressBar({
  value,
  max = 100,
  tone = "primary",
  size = "md",
  label,
  showPercent = false,
  className = "",
}: ProgressBarProps) {
  const pct =
    max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;

  return (
    <div className={className}>
      {label || showPercent ? (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-ink-secondary">{label ?? ""}</span>
          {showPercent ? (
            <span className="font-semibold tabular-nums text-ink">{pct}%</span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
        className={`w-full overflow-hidden rounded-pill bg-[#E9ECF3] ${SIZE_CLASS[size]}`}
      >
        <div
          className={`h-full rounded-pill transition-all duration-300 ${TONE_CLASS[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
