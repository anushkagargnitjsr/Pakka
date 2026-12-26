import React from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { GoalStatus } from "@/lib/store/types";

export interface StatusPillProps {
  status: GoalStatus;
  className?: string;
}

const STATUS_META: Record<
  GoalStatus,
  {
    text: string;
    container: string;
    Icon: typeof CheckCircle2;
  }
> = {
  on_track: {
    text: "On track",
    container: "bg-primary-light text-primary-dark border-primary/25",
    Icon: CheckCircle2,
  },
  needs_attention: {
    text: "Needs attention",
    container: "bg-warning-light text-warning-text border-warning/35",
    Icon: AlertTriangle,
  },
  off_track: {
    text: "Off track",
    container: "bg-danger-light text-danger border-danger/25",
    Icon: XCircle,
  },
};

export function StatusPill({ status, className = "" }: StatusPillProps) {
  const { text, container, Icon } = STATUS_META[status];
  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-pill border px-2.5 py-1 text-[11px] font-semibold leading-none whitespace-nowrap",
        container,
        className,
      ].join(" ")}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
