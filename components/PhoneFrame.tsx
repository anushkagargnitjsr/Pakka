import React from "react";

export function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full items-start justify-center sm:items-center sm:py-6 sm:px-4">
      <div className="relative flex min-h-screen w-full max-w-[390px] flex-col bg-background sm:min-h-[820px] sm:max-h-[844px] sm:overflow-hidden sm:rounded-[38px] sm:border-[8px] sm:border-[#1F2340] sm:shadow-phone">
        <div
          className="hidden sm:flex items-center justify-center bg-white pt-2 pb-1 shrink-0"
          aria-hidden="true"
        >
          <span className="h-1.5 w-20 rounded-pill bg-[#E2E6F0]" />
        </div>
        <div className="pakka-scroll flex flex-1 flex-col sm:overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
