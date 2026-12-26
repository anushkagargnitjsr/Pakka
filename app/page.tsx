"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Sparkles, Target, TrendingUp } from "lucide-react";
import {
  BottomNav,
  BottomSheet,
  Card,
  ChipGroup,
  DisclaimerFooter,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  TopBar,
  useToast,
} from "@/components";
import { usePakkaStore, type AppLanguage } from "@/lib/store";

const LANGUAGE_OPTIONS: { value: AppLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "hi-en", label: "Hinglish" },
];

const WELCOME_COPY: Record<
  AppLanguage,
  {
    sub: string;
    start: string;
    demo: string;
    pill1: string;
    pill2: string;
    pill3: string;
  }
> = {
  en: {
    sub: "Plan 6–36 month goals using plain math across Savings, Debt fund, Equity fund, and Gold. Returns shown are assumed.",
    start: "Start my goal",
    demo: "Try demo (Aarav)",
    pill1: "Deterministic TypeScript math",
    pill2: "You approve every plan change",
    pill3: "No login • Simulation only",
  },
  hi: {
    sub: "6–36 महीनों के लक्ष्य Savings, Debt fund, Equity fund और Gold के साथ प्लान करें। दिखाए गए रिटर्न अनुमानित (assumed) हैं।",
    start: "Start my goal",
    demo: "Try demo (Aarav)",
    pill1: "सटीक गणितीय गणना (no AI math)",
    pill2: "हर बदलाव आपकी मंजूरी से",
    pill3: "कोई लॉगिन नहीं • केवल सिमुलेशन",
  },
  "hi-en": {
    sub: "6–36 mahine ke goals plain math ke saath plan karo across Savings, Debt fund, Equity fund, aur Gold. Saare returns assumed hain.",
    start: "Start my goal",
    demo: "Try demo (Aarav)",
    pill1: "Pure TypeScript math (no AI guess)",
    pill2: "Har change sirf aapki approval se",
    pill3: "No login • Simulation only",
  },
};

export default function WelcomePage() {
  const router = useRouter();
  const { state, loadDemoUser, setLanguage } = usePakkaStore();
  const { showToast } = useToast();
  const [aboutOpen, setAboutOpen] = useState(false);

  const copy = WELCOME_COPY[state.language] ?? WELCOME_COPY.en;

  const handleStart = () => {
    router.push("/onboarding/goal");
  };

  const handleDemo = () => {
    loadDemoUser();
    showToast("Loaded Aarav's demo plan.", "success");
    router.push("/plan");
  };

  const handleBack = () => {
    if (state.goals.length > 0) {
      router.push("/plan");
    } else {
      setAboutOpen(true);
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Pakka"
        subtitle="Step 1 of 5 • Welcome"
        showBack
        onBack={handleBack}
        rightSlot={
          <Link
            href="/components"
            className="inline-flex min-h-[36px] items-center rounded-pill border border-line bg-white px-2.5 text-[11px] font-semibold text-ink-secondary hover:border-primary/40 hover:text-primary"
          >
            UI Kit
          </Link>
        }
      />
      <div className="px-4 pt-2.5 bg-background">
        <ProgressBar value={20} size="sm" label="Step 1 of 5" />
      </div>

      <main className="flex flex-1 flex-col justify-between gap-5 px-4 py-5">
        <div className="space-y-4">
          <div className="rounded-[20px] bg-gradient-to-br from-[#00A67E] via-[#009974] to-[#007D60] p-5 text-white shadow-[0_10px_28px_rgba(0,166,126,0.25)]">
            <div className="inline-flex items-center gap-1.5 rounded-pill bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-white">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Goal-first concept prototype</span>
            </div>

            <h2 className="mt-4 text-[26px] font-bold leading-[1.18] tracking-[-0.02em]">
              Name your goal. We&apos;ll keep it on track.
            </h2>

            <p className="mt-3 text-[13px] leading-relaxed text-white/90">
              {copy.sub}
            </p>
          </div>

          <Card className="space-y-3">
            <div className="flex items-center gap-2.5 text-[13px] text-ink-secondary">
              <Target className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{copy.pill1}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[13px] text-ink-secondary">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{copy.pill2}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[13px] text-ink-secondary">
              <TrendingUp className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{copy.pill3}</span>
            </div>
          </Card>

          <Card>
            <ChipGroup
              label="Choose language"
              options={LANGUAGE_OPTIONS}
              value={state.language}
              onChange={(lang) => {
                setLanguage(lang);
                showToast(
                  lang === "en"
                    ? "Language set to English."
                    : lang === "hi"
                      ? "Language set to Hindi."
                      : "Language set to Hinglish.",
                  "info"
                );
              }}
            />
          </Card>
        </div>

        <div className="space-y-2.5 pt-2">
          <PrimaryButton onClick={handleStart}>{copy.start}</PrimaryButton>
          <SecondaryButton onClick={handleDemo}>{copy.demo}</SecondaryButton>
          {state.goals.length > 0 ? (
            <div className="text-center">
              <Link
                href="/plan"
                className="inline-flex min-h-[48px] items-center justify-center px-3 text-[14px] font-semibold text-primary hover:underline"
              >
                Resume saved plan
              </Link>
            </div>
          ) : null}
        </div>
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />

      <BottomSheet
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        title="About Pakka"
        subtitle="Concept prototype • No real money moves"
        footer={
          <PrimaryButton onClick={() => setAboutOpen(false)}>
            Got it
          </PrimaryButton>
        }
      >
        <div className="space-y-2.5 text-[13px] leading-relaxed text-ink-secondary">
          <p>
            Pakka helps young earners in India aged 21–28 plan short-to-medium
            goals 6 to 36 months away.
          </p>
          <p>
            All calculations run deterministically in TypeScript. Returns are
            always labeled <strong>assumed</strong>, never guaranteed.
          </p>
          <p className="text-[12px] text-ink-muted">
            Concept prototype. Not affiliated with Groww. Not investment advice.
          </p>
        </div>
      </BottomSheet>
    </div>
  );
}
