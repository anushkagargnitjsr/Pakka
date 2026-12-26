import React from "react";
import { ASSET_CLASSES, type Allocation, type AssetClass } from "@/lib/store/types";

export const ASSET_COLOR_MAP: Record<AssetClass, string> = {
  Savings: "#3B82F6",
  "Debt fund": "#00A67E",
  "Equity fund": "#5B5CE6",
  Gold: "#D69E2E",
};

export interface AllocationBarProps {
  allocation: Allocation;
  title?: string;
  showLegend?: boolean;
  height?: "sm" | "md" | "lg";
  className?: string;
}

const HEIGHT_CLASS = {
  sm: "h-2.5",
  md: "h-3.5",
  lg: "h-5",
};

export function AllocationBar({
  allocation,
  title,
  showLegend = true,
  height = "md",
  className = "",
}: AllocationBarProps) {
  const total = ASSET_CLASSES.reduce(
    (sum, key) => sum + Math.max(0, allocation[key] ?? 0),
    0
  );

  const normalized = ASSET_CLASSES.map((asset) => {
    const raw = Math.max(0, allocation[asset] ?? 0);
    const widthPct = total > 0 ? (raw / total) * 100 : 0;
    return {
      asset,
      pct: raw,
      widthPct,
      color: ASSET_COLOR_MAP[asset],
    };
  });

  return (
    <div className={className}>
      {title ? (
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[13px] font-medium text-ink-secondary">{title}</p>
          <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
            Total {Math.round(total)}%
          </span>
        </div>
      ) : null}

      <div
        role="img"
        aria-label={`Asset allocation: ${normalized
          .map((item) => `${item.asset} ${item.pct}%`)
          .join(", ")}`}
        className={`flex w-full overflow-hidden rounded-pill bg-[#E9ECF3] ${HEIGHT_CLASS[height]}`}
      >
        {normalized.map((item) =>
          item.widthPct > 0 ? (
            <div
              key={item.asset}
              title={`${item.asset}: ${item.pct}%`}
              className="h-full transition-all duration-300 first:rounded-l-pill last:rounded-r-pill"
              style={{
                width: `${item.widthPct}%`,
                backgroundColor: item.color,
              }}
            />
          ) : null
        )}
      </div>

      {showLegend ? (
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
          {normalized.map((item) => (
            <div
              key={item.asset}
              className="flex items-center justify-between gap-2 text-[12px]"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-ink-secondary">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{item.asset}</span>
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {item.pct}%
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
