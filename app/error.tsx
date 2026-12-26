"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { DisclaimerFooter, PrimaryButton, TopBar } from "@/components";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar title="Something went wrong" showBack backHref="/home" />
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger-light text-danger">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-[18px] font-bold text-ink">
          Could not load this screen
        </h2>
        <p className="mt-2 max-w-[270px] text-[13px] leading-relaxed text-ink-muted">
          {error.message || "An unexpected issue happened. Your saved local data is safe."}
        </p>
        <div className="mt-6 w-full max-w-[200px]">
          <PrimaryButton onClick={() => reset()}>Try again</PrimaryButton>
        </div>
      </main>
      <DisclaimerFooter />
    </div>
  );
}
