"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Home, MessageCircleQuestion, User } from "lucide-react";

export type NavTab = "home" | "ask" | "activity" | "profile";

interface NavItem {
  id: NavTab;
  label: string;
  href: string;
  Icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", href: "/home", Icon: Home },
  { id: "ask", label: "Ask", href: "/ask", Icon: MessageCircleQuestion },
  { id: "activity", label: "Activity", href: "/activity", Icon: Activity },
  { id: "profile", label: "Profile", href: "/profile", Icon: User },
];

export interface BottomNavProps {
  activeTab?: NavTab;
  className?: string;
}

export function BottomNav({ activeTab, className = "" }: BottomNavProps) {
  const pathname = usePathname();

  const resolvedActive: NavTab =
    activeTab ??
    (pathname?.startsWith("/ask")
      ? "ask"
      : pathname?.startsWith("/activity")
        ? "activity"
        : pathname?.startsWith("/profile")
          ? "profile"
          : "home");

  return (
    <nav
      aria-label="Primary navigation"
      className={[
        "sticky bottom-0 z-30 grid grid-cols-4 border-t border-[#ECEEF4] bg-white/95 px-2 pt-1.5 pb-2 backdrop-blur-sm",
        className,
      ].join(" ")}
    >
      {NAV_ITEMS.map(({ id, label, href, Icon }) => {
        const isActive = resolvedActive === id;
        return (
          <Link
            key={id}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={[
              "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-1 py-1 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              isActive
                ? "text-primary"
                : "text-ink-muted hover:text-ink-secondary",
            ].join(" ")}
          >
            <span
              className={[
                "flex h-7 w-12 items-center justify-center rounded-pill transition-colors",
                isActive ? "bg-primary-light" : "bg-transparent",
              ].join(" ")}
            >
              <Icon
                className="h-[18px] w-[18px]"
                strokeWidth={isActive ? 2.4 : 2}
                aria-hidden="true"
              />
            </span>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
