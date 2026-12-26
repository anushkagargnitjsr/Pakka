"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? "Bottom sheet"}
    >
      <div
        className="absolute inset-0 bg-ink/45 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-[390px] flex-col rounded-t-[24px] bg-white shadow-sheet sm:rounded-[24px]">
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-pill bg-line" aria-hidden="true" />
        </div>
        {title || subtitle ? (
          <div className="flex items-start justify-between gap-3 px-5 pt-2 pb-3 border-b border-[#F1F3F7]">
            <div>
              {title ? (
                <h2 className="text-[17px] font-bold tracking-[-0.01em] text-ink">
                  {title}
                </h2>
              ) : null}
              {subtitle ? (
                <p className="mt-0.5 text-[13px] text-ink-muted">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sheet"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
        <div className="pakka-scroll overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="border-t border-[#F1F3F7] bg-white px-5 py-3.5 rounded-b-[24px]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
