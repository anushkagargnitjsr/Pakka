"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AllocationBar,
  BottomNav,
  BottomSheet,
  Card,
  ChipGroup,
  DisclaimerFooter,
  EmptyState,
  PrimaryButton,
  RupeeInput,
  SecondaryButton,
  SkeletonCard,
  Slider,
  StatusPill,
  TextButton,
  TopBar,
  useToast,
} from "@/components";
import {
  DEFAULT_ASSUMED_RATES,
  computeTargetAtPurchase,
  earliestDate,
  getAllocationForMonth,
  getEngineWarnings,
  projectPath,
  requiredMonthly,
  toStoreAllocation,
  type EngineAllocation,
  type EngineInput,
} from "@/lib/engine";
import { formatINR, formatMonthLabel } from "@/lib/format";
import { usePakkaStore, type AppLanguage } from "@/lib/store";
import { addMonthsToIsoMonth } from "@/lib/store/demo";
import {
  incomeTypeToStability,
  loadOnboardingDraft,
} from "@/lib/store/onboarding";

interface ExplainPayload {
  headline: string;
  why: string;
  tradeoff: string;
  whatIfYouDoNothing: string;
}

const LANGUAGE_OPTIONS: { value: AppLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "hi-en", label: "Hinglish" },
];

interface TimelineSegment {
  startMonth: number;
  endMonth: number;
  label: string;
  allocation: EngineAllocation;
}

function buildTimelineSegments(
  schedule: ReturnType<typeof projectPath>["schedule"]
): TimelineSegment[] {
  const segments: TimelineSegment[] = [];
  for (const row of schedule) {
    const { savings, debt, equity, gold } = row.allocation;
    const parts: string[] = [];
    if (debt > 0) parts.push(`${debt}% Debt fund`);
    if (savings > 0) parts.push(`${savings}% Savings`);
    if (equity > 0) parts.push(`${equity}% Equity fund`);
    if (gold > 0) parts.push(`${gold}% Gold`);
    const label =
      debt === 50 && savings === 50
        ? "Half Debt fund, half Savings"
        : parts.join(", ");

    const prev = segments[segments.length - 1];
    if (prev && prev.label === label) {
      prev.endMonth = row.month;
    } else {
      segments.push({
        startMonth: row.month,
        endMonth: row.month,
        label,
        allocation: row.allocation,
      });
    }
  }
  return segments;
}

function PlanScreenContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const goalIdParam = searchParams.get("goalId");

  const {
    state,
    hydrated,
    loadDemoUser,
    setLanguage,
    updateGoal,
    addGoal,
    addPlanVersion,
  } = usePakkaStore();
  const { showToast } = useToast();

  // Interactive overrides so "Change something" and shortfall choices recalculate live.
  const [targetTodayOverride, setTargetTodayOverride] = useState<number | null>(null);
  const [horizonOverride, setHorizonOverride] = useState<number | null>(null);
  const [capacityOverride, setCapacityOverride] = useState<number | null>(null);
  const [inflationOverride, setInflationOverride] = useState<number | null>(null);
  const [currentSavingsOverride, setCurrentSavingsOverride] = useState<number | null>(null);

  const [explain, setExplain] = useState<ExplainPayload | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);

  const [whyOpen, setWhyOpen] = useState(false);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);

  const [approveOpen, setApproveOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);

  const [ttsSupported, setTtsSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const [draftSnapshot, setDraftSnapshot] = useState(() => loadOnboardingDraft());

  useEffect(() => {
    setDraftSnapshot(loadOnboardingDraft());
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      setTtsSupported(true);
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [hydrated, state.goals.length]);

  const activeGoal = useMemo(() => {
    if (goalIdParam) {
      const found = state.goals.find((g) => g.id === goalIdParam);
      if (found) return found;
    }
    return state.goals[0] ?? null;
  }, [goalIdParam, state.goals]);

  // Reset overrides when switching goals.
  useEffect(() => {
    setTargetTodayOverride(null);
    setHorizonOverride(null);
    setCapacityOverride(null);
    setInflationOverride(null);
    setCurrentSavingsOverride(null);
  }, [goalIdParam]);

  const plan = useMemo(() => {
    if (!activeGoal && !draftSnapshot.targetToday) return null;

    const baseHorizon = activeGoal?.horizonMonths ?? draftSnapshot.horizonMonths ?? 24;
    const baseInflation =
      activeGoal?.priceInflationPct ?? draftSnapshot.priceInflationPct ?? 5;
    const baseTargetToday =
      activeGoal?.targetToday ??
      (draftSnapshot.targetToday > 0
        ? draftSnapshot.targetToday
        : Math.round(
            (activeGoal?.targetAmount ?? 120000) /
              Math.pow(1 + baseInflation / 100, baseHorizon / 12)
          ));
    const baseCurrentSavings =
      activeGoal?.currentSaved ?? draftSnapshot.currentSavings ?? 0;
    const baseCapacity =
      activeGoal?.monthlyCapacity ??
      (draftSnapshot.monthlyCapacity > 0 ? draftSnapshot.monthlyCapacity : 5000);

    const targetToday = targetTodayOverride ?? baseTargetToday;
    const horizonMonths = horizonOverride ?? baseHorizon;
    const priceInflationPct = inflationOverride ?? baseInflation;
    const currentSavings = currentSavingsOverride ?? baseCurrentSavings;
    const monthlyCapacity = capacityOverride ?? baseCapacity;

    const incomeStability =
      activeGoal?.incomeStability ??
      (draftSnapshot.incomeType
        ? incomeTypeToStability(draftSnapshot.incomeType)
        : "stable");
    const riskComfort =
      activeGoal?.riskComfortEngine ??
      (draftSnapshot.riskComfort ||
        (state.profile?.riskComfort === "cautious"
          ? "low"
          : state.profile?.riskComfort === "growth"
            ? "high"
            : "medium"));
    const hasEmergencyFund =
      activeGoal?.hasEmergencyFund ??
      (draftSnapshot.hasEmergencyFund !== null
        ? draftSnapshot.hasEmergencyFund
        : (state.profile?.emergencyBuffer ?? 0) > 0);

    const assumedRates = {
      savings:
        activeGoal?.assumedSavingsRatePct ?? DEFAULT_ASSUMED_RATES.savings,
      debt: activeGoal?.assumedDebtRatePct ?? DEFAULT_ASSUMED_RATES.debt,
    };

    const engineBase: EngineInput = {
      targetToday,
      horizonMonths,
      priceInflationPct,
      currentSavings,
      monthlyContribution: 0,
      monthlyCapacity,
      incomeStability,
      riskComfort,
      hasEmergencyFund,
      assumedRates,
      currentMonth: 0,
    };

    const targetAmountOverride =
      targetTodayOverride === null &&
      inflationOverride === null &&
      horizonOverride === null &&
      activeGoal?.approved &&
      activeGoal.targetAmount > 0
        ? activeGoal.targetAmount
        : undefined;

    const reqMonthly = requiredMonthly(
      engineBase,
      targetAmountOverride !== undefined
        ? { targetAmountOverride }
        : undefined
    );
    const hasApprovedMonthly =
      capacityOverride === null &&
      targetTodayOverride === null &&
      horizonOverride === null &&
      inflationOverride === null &&
      activeGoal?.approved &&
      activeGoal.monthlyContribution > 0;

    const capacityTooLow = monthlyCapacity < reqMonthly;
    const activeMonthly = hasApprovedMonthly
      ? activeGoal.monthlyContribution
      : capacityTooLow
        ? monthlyCapacity
        : reqMonthly;

    const activeInput: EngineInput = {
      ...engineBase,
      monthlyContribution: activeMonthly,
    };
    const projection = projectPath(
      activeInput,
      targetAmountOverride !== undefined
        ? { targetAmountOverride }
        : undefined
    );
    const reqProjection = projectPath(
      {
        ...engineBase,
        monthlyContribution: reqMonthly,
      },
      targetAmountOverride !== undefined
        ? { targetAmountOverride }
        : undefined
    );

    const targetAmount =
      targetAmountOverride !== undefined
        ? targetAmountOverride
        : computeTargetAtPurchase(targetToday, horizonMonths, priceInflationPct);

    const allSavingsProj = projectPath(activeInput, {
      allocationOverride: { savings: 100, debt: 0, equity: 0, gold: 0 },
      targetAmountOverride,
    });
    const allDebtProj = projectPath(activeInput, {
      allocationOverride: { savings: 0, debt: 100, equity: 0, gold: 0 },
      targetAmountOverride,
    });
    const equityFall20End = Math.round(projection.endingBalance * 0.8);

    const allocNow = getAllocationForMonth({
      monthsRemaining: horizonMonths,
      totalHorizonMonths: horizonMonths,
      incomeStability,
      riskComfort,
      hasEmergencyFund,
    });
    const allocationDisplay =
      activeGoal?.approved && horizonOverride === null
        ? activeGoal.allocation
        : toStoreAllocation(allocNow);
    const timeline = buildTimelineSegments(projection.schedule);
    const warnings = getEngineWarnings(activeInput);

    const earliest = capacityTooLow ? earliestDate(activeInput) : null;
    const inflationFactor =
      horizonMonths > 0
        ? Math.pow(1 + priceInflationPct / 100, horizonMonths / 12)
        : 1;
    const lowerTargetToday =
      Math.floor(Math.max(1000, projection.endingBalance) / inflationFactor / 100) *
      100;

    return {
      goalName: activeGoal?.name ?? draftSnapshot.goalName ?? "My Goal",
      category: activeGoal?.category ?? draftSnapshot.category ?? "other",
      targetToday,
      targetAmount,
      horizonMonths,
      priceInflationPct,
      currentSavings,
      monthlyCapacity,
      requiredMonthly: reqMonthly,
      activeMonthly,
      capacityTooLow,
      monthlyShortfall: Math.max(0, reqMonthly - monthlyCapacity),
      earliest,
      lowerTargetToday,
      projection,
      reqProjection,
      allSavingsProj,
      allDebtProj,
      equityFall20End,
      allocationNow: allocNow,
      allocationDisplay,
      timeline,
      warnings,
      input: activeInput,
      incomeStability,
      riskComfort,
      hasEmergencyFund,
    };
  }, [
    activeGoal,
    draftSnapshot,
    state.profile,
    targetTodayOverride,
    horizonOverride,
    capacityOverride,
    inflationOverride,
    currentSavingsOverride,
  ]);

  useEffect(() => {
    if (!plan) return;
    let cancelled = false;
    setExplainLoading(true);
    fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: state.language,
        engineResult: {
          targetAmount: Math.round(plan.targetAmount),
          endingBalance: Math.round(plan.projection.endingBalance),
          shortfall: Math.round(plan.projection.shortfall),
          monthlyContribution: plan.activeMonthly,
          horizonMonths: plan.horizonMonths,
        },
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ExplainPayload | null) => {
        if (!cancelled && data) setExplain(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setExplainLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [plan, state.language]);

  const chartData = useMemo(() => {
    if (!plan) return [];
    const points = [
      {
        month: "M0",
        money: Math.round(plan.currentSavings),
        price: Math.round(plan.targetToday),
      },
    ];
    for (const row of plan.projection.schedule) {
      points.push({
        month: `M${row.month}`,
        money: Math.round(row.balanceWithAccrued),
        price: Math.round(
          computeTargetAtPurchase(
            plan.targetToday,
            row.month,
            plan.priceInflationPct
          )
        ),
      });
    }
    return points;
  }, [plan]);

  const toggleListen = () => {
    if (!ttsSupported || !plan) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const summary = `Save rupees ${plan.activeMonthly} a month to reach rupees ${Math.round(plan.targetAmount)} in ${plan.horizonMonths} months. With assumed returns, your plan is projected to end at rupees ${Math.round(plan.projection.endingBalance)}. All returns are assumed, not guaranteed.`;
    const utterance = new SpeechSynthesisUtterance(summary);
    utterance.lang = state.language === "hi" ? "hi-IN" : "en-IN";
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const handleConfirmApprove = () => {
    if (!plan || !consentChecked) return;

    const targetIsoMonth = addMonthsToIsoMonth(
      state.currentMonth,
      plan.horizonMonths
    );

    let savedGoalId = activeGoal?.id ?? "";
    if (activeGoal) {
      updateGoal(activeGoal.id, {
        name: plan.goalName,
        targetToday: plan.targetToday,
        targetAmount: Math.round(plan.targetAmount),
        currentSaved: plan.currentSavings,
        horizonMonths: plan.horizonMonths,
        targetMonth: targetIsoMonth,
        priceInflationPct: plan.priceInflationPct,
        monthlyContribution: plan.activeMonthly,
        monthlyCapacity: plan.monthlyCapacity,
        status: plan.projection.status,
        assumedAnnualReturnPct: plan.input.assumedRates.debt,
        allocation: plan.allocationDisplay,
        incomeStability: plan.incomeStability,
        riskComfortEngine: plan.riskComfort,
        hasEmergencyFund: plan.hasEmergencyFund,
        approved: true,
      });
    } else {
      const created = addGoal({
        name: plan.goalName,
        category: plan.category,
        targetToday: plan.targetToday,
        targetAmount: Math.round(plan.targetAmount),
        currentSaved: plan.currentSavings,
        horizonMonths: plan.horizonMonths,
        targetMonth: targetIsoMonth,
        priceInflationPct: plan.priceInflationPct,
        monthlyContribution: plan.activeMonthly,
        monthlyCapacity: plan.monthlyCapacity,
        priority: state.goals.length + 1,
        status: plan.projection.status,
        assumedAnnualReturnPct: plan.input.assumedRates.debt,
        allocation: plan.allocationDisplay,
        incomeStability: plan.incomeStability,
        riskComfortEngine: plan.riskComfort,
        hasEmergencyFund: plan.hasEmergencyFund,
        pausedMonths: 0,
        approved: true,
      });
      savedGoalId = created.id;
    }

    const versionNumber =
      state.planVersions.reduce((max, p) => Math.max(max, p.version), 0) + 1;

    addPlanVersion({
      simulatedMonth: state.currentMonth,
      summary: `Plan v${versionNumber} approved: ${formatINR(plan.activeMonthly)}/mo for ${plan.goalName} toward ${formatINR(plan.targetAmount)} (assumed returns).`,
      reason: "User explicitly ticked consent and confirmed simulated plan",
      approvedByUser: true,
      totalMonthlyContribution: plan.activeMonthly,
      allocationsByGoal: {
        [savedGoalId || "goal-1"]: plan.allocationDisplay,
      },
      assumedAnnualReturnByGoal: {
        [savedGoalId || "goal-1"]: plan.input.assumedRates.debt,
      },
    });

    setApproveOpen(false);
    setConsentChecked(false);
    showToast(`Plan v${versionNumber} approved (simulation only).`, "success");
    router.push("/home");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Your plan"
        subtitle={plan ? `${plan.goalName} • ${plan.horizonMonths} months` : "Review plan"}
        backHref="/home"
        rightSlot={
          plan && ttsSupported ? (
            <button
              type="button"
              onClick={toggleListen}
              aria-label={speaking ? "Stop reading plan" : "Listen to plan summary"}
              className={[
                "inline-flex min-h-[36px] items-center gap-1 rounded-pill border px-2.5 text-[11px] font-semibold transition-colors",
                speaking
                  ? "border-primary bg-primary-light text-primary-dark"
                  : "border-line bg-white text-ink-secondary hover:border-primary/40 hover:text-primary",
              ].join(" ")}
            >
              {speaking ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Listen</span>
                </>
              )}
            </button>
          ) : undefined
        }
      />

      <main className="flex-1 space-y-4 px-4 pt-4 pb-16">
        {!hydrated ? (
          <div className="space-y-3">
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
          </div>
        ) : !plan ? (
          <EmptyState
            icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
            title="No goal to plan yet"
            description="Create a goal in under 2 minutes or try Aarav's demo plan."
            actionLabel="Try demo (Aarav)"
            onAction={() => {
              loadDemoUser();
              showToast("Loaded Aarav's demo plan.", "success");
            }}
            secondaryAction={
              <Link
                href="/onboarding/goal"
                className="inline-flex min-h-[48px] items-center px-3 text-[14px] font-semibold text-primary hover:underline"
              >
                Start my goal
              </Link>
            }
          />
        ) : (
          <>
            {/* Headline card */}
            <Card className="bg-ink text-white border-0 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-[20px] font-bold leading-snug tracking-[-0.01em]">
                  Save {formatINR(plan.activeMonthly)} a month to reach{" "}
                  {formatINR(plan.targetAmount)}
                </h2>
                <StatusPill status={plan.projection.status} />
              </div>
              <p className="text-[12px] text-white/75">
                Projected ending balance:{" "}
                <strong className="text-white tabular-nums">
                  {formatINR(plan.projection.endingBalance)}
                </strong>{" "}
                (assumed returns) • Target date{" "}
                {formatMonthLabel(
                  addMonthsToIsoMonth(state.currentMonth, plan.horizonMonths)
                )}
              </p>
            </Card>

            {/* Emergency fund warning */}
            {plan.warnings.map((w, idx) => (
              <Card
                key={idx}
                className="flex items-start gap-2.5 border-warning/35 bg-warning-light"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <p className="text-[12px] leading-relaxed text-ink">{w}</p>
              </Card>
            ))}

            {/* Can you do it without equity? */}
            <Card className="border-primary/25 bg-primary-light/60 space-y-1.5">
              <p className="text-[12px] font-bold uppercase tracking-wide text-primary-dark">
                Can you do it without equity?
              </p>
              {plan.reqProjection.endingBalance >= plan.targetAmount - 1 &&
              plan.allocationNow.equity === 0 &&
              !plan.capacityTooLow ? (
                <p className="text-[14px] leading-relaxed text-ink">
                  <strong>Yes, with 0% equity</strong>, projected{" "}
                  <strong className="tabular-nums">
                    {formatINR(plan.reqProjection.endingBalance)}
                  </strong>{" "}
                  (assumed returns) by month {plan.horizonMonths}.
                </p>
              ) : plan.capacityTooLow ? (
                <p className="text-[14px] leading-relaxed text-ink">
                  With {formatINR(plan.monthlyCapacity)}/mo and{" "}
                  <strong>0% equity</strong>, you finish at{" "}
                  <strong className="tabular-nums">
                    {formatINR(plan.projection.endingBalance)}
                  </strong>{" "}
                  (short by{" "}
                  <strong className="tabular-nums">
                    {formatINR(plan.projection.shortfall)}
                  </strong>
                  ). We never add equity to catch up—pick a safe adjustment
                  below.
                </p>
              ) : (
                <p className="text-[14px] leading-relaxed text-ink">
                  Yes—you can reach{" "}
                  <strong className="tabular-nums">
                    {formatINR(plan.reqProjection.endingBalance)}
                  </strong>{" "}
                  (assumed) with {plan.allocationNow.equity}% equity (shifts to
                  0% by 18 months left).
                </p>
              )}
            </Card>

            {/* Capacity shortfall card with 3 live-recalculating choices */}
            {plan.capacityTooLow ? (
              <Card className="border-danger/30 bg-danger-light/60 space-y-3">
                <div>
                  <p className="text-[14px] font-bold text-danger">
                    Shortfall of {formatINR(plan.projection.shortfall)} with{" "}
                    {formatINR(plan.monthlyCapacity)}/mo
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
                    All debt ends around{" "}
                    <strong className="tabular-nums text-ink">
                      {formatINR(plan.allDebtProj.endingBalance)}
                    </strong>{" "}
                    (assumed), still short of {formatINR(plan.targetAmount)}.
                    Choose one adjustment:
                  </p>
                </div>

                <div className="space-y-2">
                  <PrimaryButton
                    onClick={() => {
                      setCapacityOverride(plan.requiredMonthly);
                      showToast(
                        `Updated monthly capacity to ${formatINR(plan.requiredMonthly)}.`,
                        "success"
                      );
                    }}
                  >
                    Add {formatINR(plan.monthlyShortfall)} a month
                  </PrimaryButton>
                  <SecondaryButton
                    onClick={() => {
                      if (plan.earliest?.achievable && plan.earliest.earliestMonth) {
                        setHorizonOverride(plan.earliest.earliestMonth);
                        showToast(
                          `Moved goal date to month ${plan.earliest.earliestMonth}.`,
                          "info"
                        );
                      } else {
                        setHorizonOverride(Math.min(36, plan.horizonMonths + 6));
                        showToast("Extended target date by 6 months.", "info");
                      }
                    }}
                  >
                    Move my date
                    {plan.earliest?.achievable && plan.earliest.earliestMonth
                      ? ` (month ${plan.earliest.earliestMonth})`
                      : ""}
                  </SecondaryButton>
                  <SecondaryButton
                    onClick={() => {
                      setTargetTodayOverride(plan.lowerTargetToday);
                      showToast(
                        `Lowered today's target to ${formatINR(plan.lowerTargetToday)}.`,
                        "info"
                      );
                    }}
                  >
                    Lower the target ({formatINR(plan.lowerTargetToday)} today)
                  </SecondaryButton>
                </div>
              </Card>
            ) : null}

            {/* Allocation today + Timeline */}
            <Card className="space-y-4">
              <AllocationBar
                title="Today's asset mix"
                allocation={plan.allocationDisplay}
              />

              <div className="border-t border-[#F1F3F7] pt-3 space-y-2">
                <p className="text-[12px] font-bold text-ink">
                  Safety timeline (glide path)
                </p>
                <div className="space-y-2">
                  {plan.timeline.map((seg, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-[10px] bg-background px-3 py-2 text-[12px]"
                    >
                      <span className="font-semibold text-ink tabular-nums">
                        Months {seg.startMonth}–{seg.endMonth}
                      </span>
                      <span className="text-right text-ink-secondary">
                        {seg.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Line chart: projected money vs rising price */}
            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-ink">
                  Projected money vs rising price
                </h3>
                <span className="text-[11px] font-medium text-ink-muted">
                  Assumed
                </span>
              </div>
              <div className="h-[205px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEEF4" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 10, fill: "#757B96" }}
                      interval="preserveStartEnd"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#757B96" }}
                      tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      formatter={(val: number, name: string) => [
                        formatINR(val),
                        name === "money" ? "Projected money" : "Rising price",
                      ]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E6E8F0",
                        fontSize: "12px",
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "11px" }}
                      formatter={(val: string) =>
                        val === "money" ? "Projected money (assumed)" : "Rising price"
                      }
                    />
                    <Line
                      type="monotone"
                      dataKey="money"
                      stroke="#00A67E"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="price"
                      stroke="#1F2340"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Comparison rows */}
            <Card className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-ink">
                Compare approaches
              </h3>
              <div className="space-y-2 text-[12px]">
                <div className="flex items-center justify-between gap-3 rounded-[12px] bg-background p-3">
                  <div>
                    <p className="font-semibold text-ink">All Savings</p>
                    <p className="text-ink-muted">
                      {plan.input.assumedRates.savings}% assumed p.a.
                    </p>
                  </div>
                  <p className="font-bold tabular-nums text-ink">
                    {formatINR(plan.allSavingsProj.endingBalance)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-[12px] border border-primary/35 bg-primary-light/60 p-3">
                  <div>
                    <p className="font-semibold text-primary-dark">
                      Our plan (glide path)
                    </p>
                    <p className="text-ink-secondary">
                      Assumed returns, shifts safer near goal
                    </p>
                  </div>
                  <p className="font-bold tabular-nums text-ink">
                    {formatINR(plan.projection.endingBalance)}
                  </p>
                </div>

                <div className="rounded-[12px] border border-warning/30 bg-warning-light/60 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-ink">Equity fund</p>
                    <span className="text-[11px] font-semibold text-warning tabular-nums">
                      If −20%: {formatINR(plan.equityFall20End)}
                    </span>
                  </div>
                  <p className="text-ink-secondary leading-snug">
                    Not predictable; a 20% fall near the date could leave you
                    short.
                  </p>
                </div>
              </div>
            </Card>

            {/* Expandable Why this plan? & Assumptions */}
            <Card padding="none" className="divide-y divide-[#F1F3F7]">
              <div>
                <button
                  type="button"
                  onClick={() => setWhyOpen((prev) => !prev)}
                  aria-expanded={whyOpen}
                  className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left text-[14px] font-bold text-ink"
                >
                  <span>Why this plan?</span>
                  {whyOpen ? (
                    <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  )}
                </button>
                {whyOpen ? (
                  <div className="px-4 pb-4 space-y-2 text-[13px] leading-relaxed text-ink-secondary">
                    {explainLoading ? (
                      <p className="text-ink-muted">Loading explanation...</p>
                    ) : explain ? (
                      <>
                        <p className="font-semibold text-ink">{explain.headline}</p>
                        <p>{explain.why}</p>
                        <p className="text-[12px] text-ink-muted">
                          <strong>Trade-off:</strong> {explain.tradeoff}
                        </p>
                        <p className="text-[12px] text-ink-muted">
                          <strong>If you do nothing:</strong>{" "}
                          {explain.whatIfYouDoNothing}
                        </p>
                      </>
                    ) : (
                      <p>
                        Your plan uses deterministic monthly rules to shift into
                        safer asset classes as the purchase date approaches.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setAssumptionsOpen((prev) => !prev)}
                  aria-expanded={assumptionsOpen}
                  className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left text-[14px] font-bold text-ink"
                >
                  <span>Assumptions</span>
                  {assumptionsOpen ? (
                    <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  )}
                </button>
                {assumptionsOpen ? (
                  <ul className="px-4 pb-4 space-y-1.5 text-[12px] leading-relaxed text-ink-secondary list-disc pl-8">
                    <li>
                      Savings assumed rate:{" "}
                      <strong>{plan.input.assumedRates.savings}% p.a.</strong>
                    </li>
                    <li>
                      Debt fund assumed rate:{" "}
                      <strong>{plan.input.assumedRates.debt}% p.a.</strong>
                    </li>
                    <li>
                      Yearly price rise (assumed):{" "}
                      <strong>{plan.priceInflationPct}%</strong>
                    </li>
                    <li>
                      End-of-month contributions; interest accrues monthly and
                      compounds at months 12, 24, 36 and the final month.
                    </li>
                    <li>
                      Asset classes only (Savings, Debt fund, Equity fund,
                      Gold). Returns are assumed, never guaranteed.
                    </li>
                  </ul>
                ) : null}
              </div>
            </Card>

            {/* Language switch */}
            <Card>
              <ChipGroup
                label="Explanation language"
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

            {/* Main CTAs */}
            <div className="space-y-2.5 pt-1">
              <PrimaryButton
                onClick={() => {
                  setConsentChecked(false);
                  setApproveOpen(true);
                }}
              >
                Approve plan
              </PrimaryButton>
              <div className="grid grid-cols-2 gap-2.5">
                <SecondaryButton onClick={() => setChangeOpen(true)}>
                  Change something
                </SecondaryButton>
                <SecondaryButton onClick={() => router.push("/ask")}>
                  Ask a question
                </SecondaryButton>
              </div>
            </div>
          </>
        )}
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />

      {/* Approve plan BottomSheet */}
      {plan ? (
        <BottomSheet
          open={approveOpen}
          onClose={() => setApproveOpen(false)}
          title="Approve simulated plan"
          subtitle="No real money moves in this prototype"
          footer={
            <div className="grid grid-cols-2 gap-2.5">
              <SecondaryButton onClick={() => setApproveOpen(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton
                disabled={!consentChecked}
                onClick={handleConfirmApprove}
              >
                Confirm (simulated)
              </PrimaryButton>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 text-[12px]">
              <div className="rounded-[12px] bg-background p-3">
                <p className="text-ink-muted">Monthly amount</p>
                <p className="mt-0.5 text-[15px] font-bold text-ink tabular-nums">
                  {formatINR(plan.activeMonthly)}
                </p>
              </div>
              <div className="rounded-[12px] bg-background p-3">
                <p className="text-ink-muted">Target date</p>
                <p className="mt-0.5 text-[15px] font-bold text-ink">
                  {formatMonthLabel(
                    addMonthsToIsoMonth(state.currentMonth, plan.horizonMonths)
                  )}
                </p>
              </div>
            </div>

            <AllocationBar title="Asset split" allocation={plan.allocationDisplay} />

            <p className="rounded-[12px] bg-primary-light/70 px-3 py-2.5 text-[12px] font-medium text-ink">
              You can pause or stop any time. All return figures are assumed.
            </p>

            <label className="flex items-start gap-2.5 cursor-pointer text-[13px] leading-snug text-ink-secondary">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#00A67E]"
              />
              <span>
                I understand this is a simulation with assumed returns, and I
                approve saving this plan version.
              </span>
            </label>
          </div>
        </BottomSheet>
      ) : null}

      {/* Change something BottomSheet */}
      {plan ? (
        <BottomSheet
          open={changeOpen}
          onClose={() => setChangeOpen(false)}
          title="Change something"
          subtitle="Adjust inputs to see the engine recalculate live"
          footer={
            <div className="space-y-2">
              <PrimaryButton onClick={() => setChangeOpen(false)}>
                Apply preview
              </PrimaryButton>
              <div className="text-center">
                <TextButton
                  onClick={() => {
                    setTargetTodayOverride(null);
                    setHorizonOverride(null);
                    setCapacityOverride(null);
                    setInflationOverride(null);
                    setCurrentSavingsOverride(null);
                    showToast("Reset to saved goal values.", "info");
                  }}
                >
                  Reset adjustments
                </TextButton>
              </div>
            </div>
          }
        >
          <div className="space-y-4">
            <RupeeInput
              label="Monthly capacity"
              value={plan.monthlyCapacity}
              onChange={(val) => setCapacityOverride(val)}
              helperText="Try ₹3,000 on Aarav to see the shortfall helper."
            />
            <div className="flex justify-end -mt-2">
              <button
                type="button"
                onClick={() => setCapacityOverride(3000)}
                className="text-[12px] font-semibold text-primary hover:underline"
              >
                Test ₹3,000 capacity
              </button>
            </div>

            <RupeeInput
              label="Price today"
              value={plan.targetToday}
              onChange={(val) => setTargetTodayOverride(val)}
            />

            <Slider
              label="Target horizon"
              value={plan.horizonMonths}
              onChange={(val) => setHorizonOverride(val)}
              min={6}
              max={36}
              unit="mo"
            />

            <Slider
              label="Yearly price rise (assumed)"
              value={plan.priceInflationPct}
              onChange={(val) => setInflationOverride(val)}
              min={0}
              max={15}
              unit="%"
            />
          </div>
        </BottomSheet>
      ) : null}
    </div>
  );
}

export default function PlanPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-full flex-1 flex-col bg-background p-4 space-y-3">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
      }
    >
      <PlanScreenContent />
    </Suspense>
  );
}
