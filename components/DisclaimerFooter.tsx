import React from "react";

export function DisclaimerFooter({ className = "" }: { className?: string }) {
  return (
    <footer
      className={[
        "px-4 py-3 text-center text-[11px] leading-snug text-ink-muted",
        className,
      ].join(" ")}
    >
      Concept prototype. Not affiliated with Groww. Not investment advice.
    </footer>
  );
}
