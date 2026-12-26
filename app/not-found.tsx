import Link from "next/link";
import { Compass } from "lucide-react";
import { BottomNav, DisclaimerFooter, PrimaryButton, TopBar } from "@/components";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar title="Page not found" showBack backHref="/home" />
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-light text-primary">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="text-[12px] font-bold uppercase tracking-wider text-primary">
          Error 404
        </p>
        <h2 className="mt-1 text-[20px] font-bold text-ink">
          We couldn&apos;t find that screen
        </h2>
        <p className="mt-2 max-w-[260px] text-[13px] leading-relaxed text-ink-muted">
          The link may have moved or been cleared. Head back to see your saved
          goals.
        </p>
        <div className="mt-6 w-full max-w-[200px]">
          <Link href="/home" className="block">
            <PrimaryButton>Go home</PrimaryButton>
          </Link>
        </div>
      </main>
      <DisclaimerFooter />
      <BottomNav />
    </div>
  );
}
