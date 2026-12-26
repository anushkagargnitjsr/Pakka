"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import {
  BottomNav,
  Card,
  ChipGroup,
  DisclaimerFooter,
  PrimaryButton,
  ProgressBar,
  RupeeInput,
  TopBar,
} from "@/components";
import {
  loadOnboardingDraft,
  patchOnboardingDraft,
  type IncomeTypeChoice,
} from "@/lib/store/onboarding";

const INCOME_TYPE_OPTIONS: { value: IncomeTypeChoice; label: string }[] = [
  { value: "fixed", label: "Fixed salary" },
  { value: "incentive", label: "Salary + incentive" },
  { value: "irregular", label: "Irregular" },
];

const EMERGENCY_OPTIONS: { value: "yes" | "no"; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "Not yet" },
];

export default function OnboardingMoneyPage() {
  const router = useRouter();

  const [monthlyTakeHome, setMonthlyTakeHome] = useState(0);
  const [currentSavings, setCurrentSavings] = useState(0);
  const [monthlyCapacity, setMonthlyCapacity] = useState(0);
  const [incomeType, setIncomeType] = useState<IncomeTypeChoice | "">("");
  const [hasEmergencyFund, setHasEmergencyFund] = useState<boolean | null>(null);

  const [errors, setErrors] = useState<{
    monthlyTakeHome?: string;
    currentSavings?: string;
    monthlyCapacity?: string;
    incomeType?: string;
    hasEmergencyFund?: string;
  }>({});

  useEffect(() => {
    const draft = loadOnboardingDraft();
    setMonthlyTakeHome(draft.monthlyTakeHome);
    setCurrentSavings(draft.currentSavings);
    setMonthlyCapacity(draft.monthlyCapacity);
    setIncomeType(draft.incomeType);
    setHasEmergencyFund(draft.hasEmergencyFund);
  }, []);

  const handleContinue = () => {
    const nextErrors: typeof errors = {};
    if (!monthlyTakeHome || monthlyTakeHome < 5000) {
      nextErrors.monthlyTakeHome =
        "Enter your monthly take-home pay (at least ₹5,000).";
    }
    if (currentSavings < 0) {
      nextErrors.currentSavings = "Amount saved cannot be negative.";
    }
    if (!monthlyCapacity || monthlyCapacity < 500) {
      nextErrors.monthlyCapacity =
        "Enter how much you can add monthly (at least ₹500).";
    } else if (monthlyTakeHome > 0 && monthlyCapacity > monthlyTakeHome) {
      nextErrors.monthlyCapacity =
        "Monthly saving cannot be more than your take-home pay.";
    }
    if (!incomeType) {
      nextErrors.incomeType = "Pick the option that best matches your income.";
    }
    if (hasEmergencyFund === null) {
      nextErrors.hasEmergencyFund =
        "Let us know if you already have an emergency buffer.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    patchOnboardingDraft({
      monthlyTakeHome,
      currentSavings,
      monthlyCapacity,
      incomeType,
      hasEmergencyFund,
    });
    router.push("/onboarding/comfort");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Your money"
        subtitle="Step 4 of 5"
        backHref="/onboarding/confirm"
      />
      <div className="px-4 pt-2.5">
        <ProgressBar value={80} size="sm" label="Step 4 of 5" />
      </div>

      <main className="flex flex-1 flex-col justify-between gap-5 px-4 py-5">
        <div className="space-y-4">
          <Card className="space-y-4">
            <RupeeInput
              label="Monthly take-home"
              value={monthlyTakeHome}
              onChange={(val) => {
                setMonthlyTakeHome(val);
                setErrors((p) => ({ ...p, monthlyTakeHome: undefined }));
                patchOnboardingDraft({ monthlyTakeHome: val });
              }}
              errorText={errors.monthlyTakeHome}
              placeholder="45,000"
            />

            <RupeeInput
              label="Already saved for this goal"
              value={currentSavings}
              onChange={(val) => {
                setCurrentSavings(val);
                setErrors((p) => ({ ...p, currentSavings: undefined }));
                patchOnboardingDraft({ currentSavings: val });
              }}
              errorText={errors.currentSavings}
              helperText="Enter 0 if you are starting fresh."
              placeholder="40,000"
            />

            <RupeeInput
              label="Amount you can add monthly"
              value={monthlyCapacity}
              onChange={(val) => {
                setMonthlyCapacity(val);
                setErrors((p) => ({ ...p, monthlyCapacity: undefined }));
                patchOnboardingDraft({ monthlyCapacity: val });
              }}
              errorText={errors.monthlyCapacity}
              placeholder="5,000"
            />
          </Card>

          <Card className="space-y-4">
            <div>
              <ChipGroup
                label="Income type"
                options={INCOME_TYPE_OPTIONS}
                value={incomeType}
                onChange={(val) => {
                  setIncomeType(val);
                  setErrors((p) => ({ ...p, incomeType: undefined }));
                  patchOnboardingDraft({ incomeType: val });
                }}
              />
              {errors.incomeType ? (
                <p className="mt-1.5 text-[12px] font-medium text-danger">
                  {errors.incomeType}
                </p>
              ) : null}
            </div>

            <div>
              <ChipGroup
                label="Do you have an emergency fund (3+ months of basic expenses)?"
                options={EMERGENCY_OPTIONS}
                value={
                  hasEmergencyFund === null
                    ? ""
                    : hasEmergencyFund
                      ? "yes"
                      : "no"
                }
                onChange={(val) => {
                  const boolVal = val === "yes";
                  setHasEmergencyFund(boolVal);
                  setErrors((p) => ({ ...p, hasEmergencyFund: undefined }));
                  patchOnboardingDraft({ hasEmergencyFund: boolVal });
                }}
              />
              {errors.hasEmergencyFund ? (
                <p className="mt-1.5 text-[12px] font-medium text-danger">
                  {errors.hasEmergencyFund}
                </p>
              ) : null}
              {hasEmergencyFund === false ? (
                <div className="mt-2.5 flex items-start gap-2 rounded-[12px] border border-warning/30 bg-warning-light p-3 text-[12px] leading-snug text-ink">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <span>
                    We&apos;ll still show your plan, along with a reminder to
                    build a basic emergency buffer first.
                  </span>
                </div>
              ) : null}
            </div>
          </Card>
        </div>

        <PrimaryButton onClick={handleContinue}>Continue</PrimaryButton>
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />
    </div>
  );
}
