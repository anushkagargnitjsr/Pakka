"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import {
  BottomNav,
  Card,
  DisclaimerFooter,
  InfoTooltip,
  PrimaryButton,
  ProgressBar,
  RupeeInput,
  SecondaryButton,
  Slider,
  TopBar,
} from "@/components";
import { computeTargetAtPurchase } from "@/lib/engine";
import { formatINR, formatMonthLabel } from "@/lib/format";
import { usePakkaStore } from "@/lib/store";
import { addMonthsToIsoMonth } from "@/lib/store/demo";
import {
  loadOnboardingDraft,
  patchOnboardingDraft,
} from "@/lib/store/onboarding";

export default function OnboardingConfirmPage() {
  const router = useRouter();
  const { state } = usePakkaStore();

  const [goalName, setGoalName] = useState("");
  const [targetToday, setTargetToday] = useState(0);
  const [horizonMonths, setHorizonMonths] = useState(24);
  const [priceInflationPct, setPriceInflationPct] = useState(5);
  const [missingCount, setMissingCount] = useState(0);

  const [errors, setErrors] = useState<{
    goalName?: string;
    targetToday?: string;
    horizonMonths?: string;
  }>({});

  useEffect(() => {
    const draft = loadOnboardingDraft();
    setGoalName(draft.goalName);
    setTargetToday(draft.targetToday);
    setHorizonMonths(draft.horizonMonths || 24);
    setPriceInflationPct(
      Number.isFinite(draft.priceInflationPct) ? draft.priceInflationPct : 5
    );
    setMissingCount(draft.missingFields?.length ?? 0);
  }, []);

  const targetAtPurchase = Math.round(
    computeTargetAtPurchase(targetToday, horizonMonths, priceInflationPct)
  );
  const targetIsoMonth = addMonthsToIsoMonth(state.currentMonth, horizonMonths);

  const updateField = <K extends "goalName" | "targetToday" | "horizonMonths" | "priceInflationPct">(
    key: K,
    val: K extends "goalName" ? string : number
  ) => {
    patchOnboardingDraft({ [key]: val });
  };

  const handleLooksRight = () => {
    const nextErrors: typeof errors = {};
    if (goalName.trim().length < 2) {
      nextErrors.goalName = "Give your goal a short name (at least 2 letters).";
    }
    if (!targetToday || targetToday < 1000) {
      nextErrors.targetToday = "Enter today's price of at least ₹1,000.";
    }
    if (horizonMonths < 6 || horizonMonths > 36) {
      nextErrors.horizonMonths = "Pick a target between 6 and 36 months.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    patchOnboardingDraft({
      goalName: goalName.trim(),
      targetToday,
      horizonMonths,
      priceInflationPct,
    });
    router.push("/onboarding/money");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Confirm your goal"
        subtitle="Step 3 of 5"
        backHref="/onboarding/goal"
      />
      <div className="px-4 pt-2.5">
        <ProgressBar value={60} size="sm" label="Step 3 of 5" />
      </div>

      <main className="flex flex-1 flex-col justify-between gap-5 px-4 py-5">
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-[14px] border border-primary/25 bg-primary-light/70 px-3.5 py-2.5 text-[12px] text-ink-secondary">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              {missingCount > 0
                ? "We filled what we could catch—please confirm or complete every detail below."
                : "Check every detail below before moving on. Nothing is saved until you approve."}
            </span>
          </div>

          <Card className="space-y-4">
            <div>
              <label
                htmlFor="confirm-goal-name"
                className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
              >
                Goal name
              </label>
              <input
                id="confirm-goal-name"
                type="text"
                value={goalName}
                onChange={(e) => {
                  setGoalName(e.target.value);
                  setErrors((prev) => ({ ...prev, goalName: undefined }));
                  updateField("goalName", e.target.value);
                }}
                placeholder="e.g. Bike"
                aria-invalid={Boolean(errors.goalName)}
                className={[
                  "min-h-[48px] w-full rounded-button border bg-white px-3.5 text-[15px] font-semibold text-ink placeholder:text-ink-muted/60 focus:outline-none focus:ring-2",
                  errors.goalName
                    ? "border-danger focus:ring-danger/20"
                    : "border-line focus:border-primary focus:ring-primary/20",
                ].join(" ")}
              />
              {errors.goalName ? (
                <p className="mt-1.5 text-[12px] font-medium text-danger">
                  {errors.goalName}
                </p>
              ) : null}
            </div>

            <RupeeInput
              label="Price today"
              value={targetToday}
              onChange={(val) => {
                setTargetToday(val);
                setErrors((prev) => ({ ...prev, targetToday: undefined }));
                updateField("targetToday", val);
              }}
              errorText={errors.targetToday}
              placeholder="1,20,000"
            />

            <div>
              <Slider
                label="Target month (6 to 36 months)"
                value={horizonMonths}
                onChange={(val) => {
                  setHorizonMonths(val);
                  setErrors((prev) => ({ ...prev, horizonMonths: undefined }));
                  updateField("horizonMonths", val);
                }}
                min={6}
                max={36}
                step={1}
                unit="mo"
                helperText={`Target date: ${formatMonthLabel(targetIsoMonth)}`}
              />
              {errors.horizonMonths ? (
                <p className="mt-1 text-[12px] font-medium text-danger">
                  {errors.horizonMonths}
                </p>
              ) : null}
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1">
                <span className="text-[13px] font-medium text-ink-secondary">
                  Expected yearly price rise
                </span>
                <InfoTooltip
                  label="About yearly price rise"
                  align="left"
                  content="Prices often creep up each year (inflation). Using an assumed 5% helps make sure your target is enough when you actually buy."
                />
              </div>
              <Slider
                value={priceInflationPct}
                onChange={(val) => {
                  setPriceInflationPct(val);
                  updateField("priceInflationPct", val);
                }}
                min={0}
                max={15}
                step={1}
                unit="%"
              />
            </div>
          </Card>

          <Card className="border-primary/30 bg-primary-light/60">
            <p className="text-[12px] font-medium text-ink-secondary">
              Estimated price in {horizonMonths} months ({formatMonthLabel(targetIsoMonth)})
            </p>
            <p className="mt-1 text-[19px] font-bold text-ink tabular-nums">
              It will likely cost {formatINR(targetAtPurchase)} by then.
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              Based on an assumed {priceInflationPct}% yearly price rise.
            </p>
          </Card>
        </div>

        <div className="space-y-2.5">
          <PrimaryButton onClick={handleLooksRight}>Looks right</PrimaryButton>
          <SecondaryButton onClick={() => router.push("/onboarding/goal")}>
            Edit my sentence
          </SecondaryButton>
        </div>
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />
    </div>
  );
}
