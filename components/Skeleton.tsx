import React from "react";

export interface SkeletonProps {
  className?: string;
  lines?: number;
}

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[8px] bg-[#E8EBF2] ${className}`}
    />
  );
}

export function SkeletonCard({ lines = 3 }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading content"
      className="rounded-card border border-[#EFF1F6] bg-white p-4 shadow-card"
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-6 w-20 rounded-pill" />
      </div>
      <div className="mt-3 space-y-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={`h-3 ${idx === lines - 1 ? "w-3/5" : "w-full"}`}
          />
        ))}
      </div>
      <Skeleton className="mt-4 h-2.5 w-full rounded-pill" />
    </div>
  );
}
