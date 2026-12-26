import React from "react";
import { Inbox } from "lucide-react";
import { PrimaryButton } from "./Buttons";

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  secondaryAction,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={[
        "flex flex-col items-center justify-center rounded-card border border-dashed border-[#D5DAE6] bg-white px-5 py-8 text-center",
        className,
      ].join(" ")}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary">
        {icon ?? <Inbox className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="text-[16px] font-bold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-ink-muted">
        {description}
      </p>
      {actionLabel && onAction ? (
        <div className="mt-5 w-full max-w-[220px]">
          <PrimaryButton onClick={onAction}>{actionLabel}</PrimaryButton>
        </div>
      ) : null}
      {secondaryAction ? <div className="mt-2">{secondaryAction}</div> : null}
    </div>
  );
}
