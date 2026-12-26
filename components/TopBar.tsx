"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export interface TopBarProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  backHref?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function TopBar({
  title,
  subtitle,
  showBack = true,
  backHref,
  onBack,
  rightSlot,
  className = "",
}: TopBarProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (backHref) {
      router.push(backHref);
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <header
      className={[
        "sticky top-0 z-30 flex min-h-[58px] items-center gap-2 border-b border-[#ECEEF4] bg-white/95 px-3 py-2 backdrop-blur-sm",
        className,
      ].join(" ")}
    >
      {showBack ? (
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-background active:bg-line/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : (
        <div className="w-1" aria-hidden="true" />
      )}

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[16px] font-bold tracking-[-0.01em] text-ink">
          {title}
        </h1>
        {subtitle ? (
          <p className="truncate text-[12px] text-ink-muted">{subtitle}</p>
        ) : null}
      </div>

      {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
    </header>
  );
}
