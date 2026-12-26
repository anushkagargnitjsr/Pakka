"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import {
  BottomNav,
  Card,
  DisclaimerFooter,
  PrimaryButton,
  ProgressBar,
  TopBar,
  useToast,
} from "@/components";
import { DEFAULT_ASSUMED_RATES, type RiskComfort } from "@/lib/engine";
import { usePakkaStore, type Goal } from "@/lib/store";
import { addMonthsToIsoMonth } from "@/lib/store/demo";
import {
  incomeTypeToStability,
  loadOnboardingDraft,
  patchOnboardingDraft,
} from "@/lib/store/onboarding";

const COMFORT_OPTIONS: {
  value: RiskComfort;
  label: string;
  helper: string;
}[] = [
  {
    value: "low",
    label: "I can't afford that",
    helper: "Keep my goal money extra steady, even if growth is slower.",
  },
  {
    value: "medium",
    label: "I could delay a little",
    helper: "Small ups and downs are okay if I stay on track overall.",
  },
  {
    value: "high",
    label: "I can absorb it",
    helper: "I can handle temporary dips on longer 25–36 month goals.",
  },
];

export default function OnboardingComfortPage() {
  const router = useRouter();
  const { state, setProfile, addGoal } = usePakkaStore();
  const { showToast } = useToast();

  const [riskComfort, setRiskComfort] = useState<RiskComfort | "">("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const draft = loadOnboardingDraft();
    setRiskComfort(draft.riskComfort);
  }, []);

  const handleBuildPlan = async () => {
    if (!riskComfort) {
      setError("Pick the response that feels closest to you.");
      return;
    }

    const draft = patchOnboardingDraft({ riskComfort });
    if (!draft.targetToday || !draft.monthlyTakeHome) {
      setError("Some earlier answers are missing. Please go back and check.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: {
            monthlyCapacity: draft.monthlyCapacity,
            incomeStability: incomeTypeToStability(draft.incomeType),
            riskComfort,
            hasEmergencyFund: draft.hasEmergencyFund ?? false,
          },
          goal: {
            name: draft.goalName || "My Goal",
            category: draft.category || "other",
            targetToday: draft.targetToday,
            horizonMonths: draft.horizonMonths || 24,
            priceInflationPct: draft.priceInflationPct ?? 5,
            currentSavings: draft.currentSavings || 0,
            assumedRates: { ...DEFAULT_ASSUMED_RATES },
            currentMonth: 0,
          },
        }),
      });

      if (!response.ok) {
        setError("Could not build your plan right now. Please try again.");
        return;
      }

      const planData = (await response.json()) as {
        goalName: string;
        category: Goal["category"];
        targetAmount: number;
        horizonMonths: number;
        requiredMonthly: number;
        assumedRates: { savings: number; debt: number };
        allocationDisplay: Goal["allocation"];
        projection: { status: Goal["status"] };
      };

      setProfile({
        name: "You",
        age: 24,
        yearsEarning: 1,
        monthlyIncome: draft.monthlyTakeHome,
        monthlyFixedExpenses: Math.max(
          0,
          draft.monthlyTakeHome - draft.monthlyCapacity
        ),
        emergencyBuffer: draft.hasEmergencyFund
          ? draft.monthlyTakeHome * 3
          : 0,
        riskComfort:
          riskComfort === "low"
            ? "cautious"
            : riskComfort === "high"
              ? "growth"
              : "balanced",
        payDay: 1,
        onboardingDone: true,
      });

      addGoal({
        name: planData.goalName,
        category: planData.category,
        targetAmount: Math.round(planData.targetAmount),
        currentSaved: draft.currentSavings || 0,
        horizonMonths: planData.horizonMonths,
        targetMonth: addMonthsToIsoMonth(
          state.currentMonth,
          planData.horizonMonths
        ),
        monthlyContribution: planData.requiredMonthly,
        priority: state.goals.length + 1,
        status: planData.projection.status,
        assumedAnnualReturnPct: planData.assumedRates.debt,
        allocation: planData.allocationDisplay,
        notes: draft.sentence || undefined,
        targetToday: draft.targetToday,
        priceInflationPct: draft.priceInflationPct ?? 5,
        monthlyCapacity: draft.monthlyCapacity,
        incomeStability: incomeTypeToStability(draft.incomeType),
        riskComfortEngine: riskComfort,
        hasEmergencyFund: draft.hasEmergencyFund ?? false,
        pausedMonths: 0,
        approved: false,
      });

      showToast("Your draft plan is ready to review.", "success");
      router.push("/plan");
    } catch {
      setError("Network error while building your plan. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Comfort check"
        subtitle="Step 5 of 5"
        backHref="/onboarding/money"
      />
      <div className="px-4 pt-2.5">
        <ProgressBar value={100} size="sm" label="Step 5 of 5" />
      </div>

      <main className="flex flex-1 flex-col justify-between gap-5 px-4 py-5">
        <div className="space-y-4">
          <Card className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              One quick question
            </p>
            <h2 className="text-[18px] font-bold leading-snug text-ink">
              Your ₹1,00,000 becomes ₹80,000 one month before you need it. What
              do you do?
            </h2>
          </Card>

          <div
            role="radiogroup"
            aria-label="Risk comfort choice"
            className="space-y-2.5"
          >
            {COMFORT_OPTIONS.map((opt) => {
              const active = riskComfort === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setRiskComfort(opt.value);
                    setError("");
                    patchOnboardingDraft({ riskComfort: opt.value });
                  }}
                  className={[
                    "flex w-full items-start gap-3 rounded-card border p-4 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    active
                      ? "border-primary bg-primary-light/70 shadow-card"
                      : "border-[#EFF1F6] bg-white shadow-card hover:border-primary/40",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                      active
                        ? "border-primary bg-primary text-white"
                        : "border-[#C7CDDC] bg-white",
                    ].join(" ")}
                    aria-hidden="true"
                  >
                    {active ? <CheckCircle2 className="h-4 w-4" /> : null}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-ink">{opt.label}</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
                      {opt.helper}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {error ? (
            <p className="text-[12px] font-medium text-danger">{error}</p>
          ) : null}
        </div>

        <PrimaryButton
          loading={loading}
          loadingText="Building your plan..."
          onClick={handleBuildPlan}
        >
          Build my plan
        </PrimaryButton>
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />
    </div>
  );
}
