"use client";

import React, { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";

export interface InfoTooltipProps {
  label?: string;
  content: string;
  align?: "left" | "right" | "center";
  className?: string;
}

export function InfoTooltip({
  label = "More info",
  content,
  align = "right",
  className = "",
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const alignClass =
    align === "left"
      ? "left-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "right-0";

  return (
    <div ref={wrapperRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={label}
        aria-expanded={open}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-background hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <Info className="h-4 w-4" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="tooltip"
          className={[
            "absolute bottom-full z-40 mb-2 w-[230px] rounded-[12px] bg-ink p-3 text-[12px] leading-relaxed text-white shadow-[0_8px_24px_rgba(31,35,64,0.22)]",
            alignClass,
          ].join(" ")}
        >
          {content}
        </div>
      ) : null}
    </div>
  );
}
