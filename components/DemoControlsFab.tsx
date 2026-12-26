"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  BottomSheet,
  PrimaryButton,
  SecondaryButton,
  Slider,
  useToast,
} from "@/components";
import {
  DEFAULT_ASSUMED_RATES,
  toStoreAllocation,
  type EngineEvent,
  type EngineInput,
  type EventEvaluation,
} from "@/lib/engine";
import { formatINR } from "@/lib/format";
import {
  usePakkaStore,
  type AlertEventType,
  type Allocation,
  type Goal,
  type ReviewAlertOption,
} from "@/lib/store";
import { addMonthsToIsoMonth, createDemoState } from "@/lib/store/demo";

function formatSplit(allocation: Allocation): string {
  const parts: string[] = [];
  if (allocation["Debt fund"] > 0) parts.push(`${allocation["Debt fund"]}% Debt`);
  if (allocation.Savings > 0) parts.push(`${allocation.Savings}% Savings`);
  if (allocation["Equity fund"] > 0) parts.push(`${allocation["Equity fund"]}% Equity`);
  if (allocation.Gold > 0) parts.push(`${allocation.Gold}% Gold`);
  return parts.join(" / ") || "100% Savings";
}

function goalToInput(goal: Goal): EngineInput {
  const inflation = goal.priceInflationPct ?? 5;
  const targetToday =
    goal.targetToday ??
    Math.round(
      goal.targetAmount / Math.pow(1 + inflation / 100, goal.horizonMonths / 12)
    );
  return {
    targetToday,
    horizonMonths: goal.horizonMonths,
    priceInflationPct: inflation,
    currentSavings: goal.currentSaved,
    monthlyContribution: goal.monthlyContribution,
    monthlyCapacity: Math.max(
      goal.monthlyCapacity ?? goal.monthlyContribution,
      goal.monthlyContribution
    ),
    incomeStability: goal.incomeStability ?? "stable",
    riskComfort: goal.riskComfortEngine ?? "medium",
    hasEmergencyFund: goal.hasEmergencyFund ?? true,
    assumedRates: {
      savings: goal.assumedSavingsRatePct ?? DEFAULT_ASSUMED_RATES.savings,
      debt: goal.assumedDebtRatePct ?? DEFAULT_ASSUMED_RATES.debt,
    },
    currentMonth: 0,
  };
}

interface DemoEventMeta {
  id: string;
  label: string;
  eventMonth: number;
  buildEvent: (input: EngineInput) => EngineEvent;
  headline: string;
  ruleFired: string;
  meansText: (evalRes: EventEvaluation) => string;
}

const DEMO_EVENTS: DemoEventMeta[] = [
  {
    id: "dip",
    label: "Market falls 15% (month 18)",
    eventMonth: 18,
    buildEvent: () => ({ type: "MARKET_DIP", pct: 15, effectiveMonth: 18 }),
    headline:
      "Markets fell 15%. Your goal money isn't in equity, so your plan is unaffected.",
    ruleFired: "NO_EQUITY_EXPOSURE (monthsRemaining <= 18 or horizon <= 24)",
    meansText: () => "Gap: ₹0. Your goal stays on track with no action needed.",
  },
  {
    id: "rally",
    label: "Market rallies 25% (month 12)",
    eventMonth: 12,
    buildEvent: () => ({ type: "MARKET_RALLY", pct: 25, effectiveMonth: 12 }),
    headline:
      "Markets are up. You're not in equity for this goal, and we don't suggest entering now.",
    ruleFired: "NO_EQUITY_ADDED_ON_RALLY (short-horizon capital protection rule)",
    meansText: () =>
      "Gap: ₹0. Chasing rallies close to your target date adds downside risk.",
  },
  {
    id: "price",
    label: "Price up 10% (month 12)",
    eventMonth: 12,
    buildEvent: (input) => ({
      type: "PRICE_CHANGE",
      newTarget: Math.round(input.targetToday * 1.1 * (1 + input.priceInflationPct / 100)),
      isFinalTarget: true,
      effectiveMonth: 13,
    }),
    headline: "On-road price jumped 10% in year 1.",
    ruleFired: "PRICE_CHANGE recomputed remaining months 13–24 with higher target",
    meansText: (evalRes) =>
      `New target is ${formatINR(evalRes.newPlan.targetAmount)}. Current plan falls short by ${formatINR(evalRes.gap)}.`,
  },
  {
    id: "rate",
    label: "RBI cuts rate 0.5 (month 6)",
    eventMonth: 6,
    buildEvent: (input) => ({
      type: "RATE_CHANGE",
      newDebt: Math.max(0, input.assumedRates.debt - 0.5),
      newSavings: Math.max(0, input.assumedRates.savings - 0.25),
      effectiveMonth: 7,
    }),
    headline: "Assumed rates fell by 0.5% (Debt) and 0.25% (Savings) from month 7.",
    ruleFired: "RATE_CHANGE applied lower assumed returns from month 7 onward",
    meansText: (evalRes) =>
      `At the old monthly amount, you finish about ${formatINR(evalRes.gap)} short (assumed returns).`,
  },
  {
    id: "raise",
    label: "Salary +20% (month 12)",
    eventMonth: 12,
    buildEvent: () => ({ type: "INCOME_RAISE", pct: 20, effectiveMonth: 13 }),
    headline: "Salary went up 20% at month 12.",
    ruleFired: "OPTIONAL_RAISE_BOOST (never required when goal is already on track)",
    meansText: (evalRes) => {
      const opt = evalRes.options[0];
      return opt?.monthlyContribution
        ? `Keeping current monthly amount is fine. Optional boost to ${formatINR(opt.monthlyContribution)}/mo finishes by month ${opt.reachedMonth ?? evalRes.newPlan.horizonMonths}.`
        : "Your current plan stays on track.";
    },
  },
  {
    id: "pause",
    label: "Job lost 2 months (month 12)",
    eventMonth: 12,
    buildEvent: () => ({ type: "INCOME_PAUSE", months: 2, startMonth: 13 }),
    headline: "Contributions paused for months 13 and 14 (no selling).",
    ruleFired: "INCOME_PAUSE skipped 2 months with NO_FORCED_REDEMPTION",
    meansText: (evalRes) => {
      const top = evalRes.options[0];
      return `Gap of ${formatINR(evalRes.gap)} if unchanged. From month 15, ${formatINR(top?.monthlyContribution ?? evalRes.newPlan.monthlyContribution)}/mo gets you back on track.`;
    },
  },
  {
    id: "tax",
    label: "Two-wheeler tax change",
    eventMonth: 12,
    buildEvent: () => ({ type: "TAX_CHANGE", pricePct: 10, effectiveMonth: 13 }),
    headline: "Two-wheeler tax change raised the on-road price by 10%.",
    ruleFired: "TWO_WHEELER_TAX_CHANGE macro factor adjusted final purchase target",
    meansText: (evalRes) =>
      `Updated on-road target is ${formatINR(evalRes.newPlan.targetAmount)} (gap ${formatINR(evalRes.gap)}).`,
  },
];

function optionTradeoff(opt: EventEvaluation["options"][number]): string {
  switch (opt.kind) {
    case "top_up_monthly":
      return "Reaches your goal on the original date, but uses more of your monthly budget.";
    case "push_date":
      return "Keeps your monthly saving comfortable, but delays buying the item.";
    case "one_time_top_up":
      return "Protects both your date and monthly budget, if you have spare cash today.";
    case "cheaper_item":
      return "Keeps both your date and monthly saving unchanged, with a smaller target.";
    case "optional_boost":
      return "Uses part of your raise to finish earlier; keeping your current amount also works.";
    case "move_to_savings_and_stop":
      return "Locks in your target balance safely with no further contributions needed.";
    default:
      return "Adjusts the plan to match the latest inputs.";
  }
}

export function DemoControlsFab() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    loadDemoUser,
    setDemoMonthNumber,
    addAlert,
  } = usePakkaStore();
  const { showToast } = useToast();

  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Hide inside UI showcase gallery and Ask chat (so chat Send button stays clear)
  if (pathname?.startsWith("/components") || pathname?.startsWith("/ask")) {
    return null;
  }

  const activeMonth = state.demoMonthNumber ?? 0;

  const createScheduledGlideAlert = (month: 19 | 22, goal: Goal) => {
    const type: AlertEventType =
      month === 19 ? "GLIDE_SHIFT_50" : "GLIDE_SHIFT_100";
    const existing = (state.alerts ?? []).some(
      (a) => a.eventType === type && a.goalId === goal.id
    );
    if (existing) return;

    const afterAlloc: Allocation =
      month === 19
        ? { Savings: 50, "Debt fund": 50, "Equity fund": 0, Gold: 0 }
        : { Savings: 100, "Debt fund": 0, "Equity fund": 0, Gold: 0 };

    const headline =
      month === 19
        ? "Month 19: Scheduled move of 50% to Savings"
        : "Month 22: Scheduled move of the rest to Savings";

    const meansForGoal =
      month === 19
        ? "With 6 months left, Pakka suggests moving half your goal balance from Debt fund to Savings for stability."
        : "With 3 months left, Pakka suggests moving the remaining balance into Savings to protect your target amount.";

    addAlert({
      goalId: goal.id,
      eventType: type,
      eventMonth: month,
      status: "pending",
      headline,
      meansForGoal,
      gap: 0,
      doNothing: false,
      beforePlan: {
        monthlyContribution: goal.monthlyContribution,
        horizonMonths: goal.horizonMonths,
        targetMonth: goal.targetMonth,
        allocation: goal.allocation,
        projectedBalance: goal.targetAmount,
        targetAmount: goal.targetAmount,
      },
      afterPlan: {
        monthlyContribution: goal.monthlyContribution,
        horizonMonths: goal.horizonMonths,
        targetMonth: goal.targetMonth,
        allocation: afterAlloc,
        projectedBalance: goal.targetAmount,
        targetAmount: goal.targetAmount,
      },
      options: [
        {
          id: `opt-glide-${month}`,
          kind: "glide_shift",
          title:
            month === 19
              ? "Approve shift to 50% Debt fund / 50% Savings"
              : "Approve shift to 100% Savings",
          tradeoff:
            "Lowers ups and downs as your purchase date gets closer, with slightly lower assumed interest.",
          suggested: true,
          newAllocation: afterAlloc,
        },
      ],
      whatIfDoNothing:
        month === 19
          ? "Keeping 100% in Debt fund leaves your money slightly more exposed to rate or NAV swings over the final 6 months."
          : "Keeping 50% in Debt fund leaves part of your target exposed right before purchase.",
      ruleFired:
        month === 19
          ? "GLIDE_PATH_RULE: monthsRemaining in 4..6 -> 50% Debt fund, 50% Savings"
          : "GLIDE_PATH_RULE: monthsRemaining <= 3 -> 100% Savings",
      inputsSummary: `Goal: ${goal.name}, Horizon: ${goal.horizonMonths} mo, Simulated month: ${month}, Current split: ${formatSplit(goal.allocation)}`,
    });

    showToast(`Scheduled alert added for Month ${month}.`, "info");
  };

  const handleMonthChange = (val: number) => {
    setDemoMonthNumber(val);
    const goal = state.goals[0];
    if (!goal) return;
    if (val === 19) createScheduledGlideAlert(19, goal);
    if (val === 22) createScheduledGlideAlert(22, goal);
  };

  const handleRunEvent = async (meta: DemoEventMeta) => {
    setBusyId(meta.id);
    try {
      let targetGoal = state.goals[0];
      if (!targetGoal) {
        loadDemoUser();
        targetGoal = createDemoState().goals[0];
      }

      setDemoMonthNumber(meta.eventMonth);
      const input = goalToInput(targetGoal);
      const event = meta.buildEvent(input);

      const eventRes = await fetch("/api/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: input, event }),
      });

      if (!eventRes.ok) {
        showToast("Could not evaluate demo event.", "error");
        return;
      }

      const evalData = (await eventRes.json()) as EventEvaluation;

      // Call /api/explain for plain-language wording
      let explainData: {
        headline?: string;
        why?: string;
        tradeoff?: string;
        whatIfYouDoNothing?: string;
      } = {};
      try {
        const expRes = await fetch("/api/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: state.language,
            engineResult: {
              targetAmount: Math.round(evalData.newPlan.targetAmount),
              endingBalance: Math.round(evalData.newPlan.endingBalance),
              shortfall: Math.round(evalData.gap),
              monthlyContribution: evalData.newPlan.monthlyContribution,
              horizonMonths: evalData.newPlan.horizonMonths,
            },
          }),
        });
        if (expRes.ok) explainData = await expRes.json();
      } catch {
        // Safe fallback wording below
      }

      const mappedOptions: ReviewAlertOption[] = evalData.options.map((opt, i) => ({
        id: opt.id,
        kind: opt.kind,
        title: opt.title,
        tradeoff: optionTradeoff(opt),
        suggested: i === 0,
        monthlyContribution: opt.monthlyContribution,
        horizonMonths: opt.horizonMonths,
        oneTimeTopUp: opt.oneTimeTopUp,
        newTargetToday: opt.newTargetToday,
        newTargetAmount: opt.newTargetAmount,
        projectedBalance: opt.projectedBalance,
        reachedMonth: opt.reachedMonth,
      }));

      // For calm no-action Dip & Rally events, doNothing=true and no option cards
      const isCalmNoAction =
        meta.id === "dip" || meta.id === "rally"
          ? true
          : evalData.doNothing && mappedOptions.length === 0;

      const suggestedOpt = mappedOptions[0];
      const afterMonthly =
        meta.id === "raise"
          ? suggestedOpt?.monthlyContribution ?? evalData.newPlan.monthlyContribution
          : suggestedOpt?.monthlyContribution ?? evalData.newPlan.monthlyContribution;

      const afterHorizon = evalData.newPlan.horizonMonths;
      const newDebt = event.type === "RATE_CHANGE" ? event.newDebt : undefined;
      const newSavings = event.type === "RATE_CHANGE" ? event.newSavings : undefined;

      addAlert({
        goalId: targetGoal.id,
        eventType: event.type,
        eventMonth: meta.eventMonth,
        status: "pending",
        headline: meta.headline,
        meansForGoal: meta.meansText(evalData),
        gap: Math.round(evalData.gap),
        doNothing: isCalmNoAction,
        beforePlan: {
          monthlyContribution: evalData.oldPlan.monthlyContribution,
          horizonMonths: evalData.oldPlan.horizonMonths,
          targetMonth: addMonthsToIsoMonth(
            state.currentMonth,
            evalData.oldPlan.horizonMonths
          ),
          allocation: toStoreAllocation(evalData.oldPlan.allocationNow),
          projectedBalance: Math.round(evalData.oldPlan.endingBalance),
          targetAmount: Math.round(evalData.oldPlan.targetAmount),
        },
        afterPlan: {
          monthlyContribution: isCalmNoAction
            ? evalData.oldPlan.monthlyContribution
            : afterMonthly,
          horizonMonths: afterHorizon,
          targetMonth: addMonthsToIsoMonth(state.currentMonth, afterHorizon),
          allocation: toStoreAllocation(evalData.newPlan.allocationNow),
          projectedBalance: Math.round(evalData.newPlan.endingBalance),
          targetAmount: Math.round(evalData.newPlan.targetAmount),
        },
        options: isCalmNoAction ? [] : mappedOptions,
        whatIfDoNothing:
          explainData.whatIfYouDoNothing ??
          (evalData.gap > 0
            ? `If you do nothing, you may finish about ${formatINR(evalData.gap)} short (assumed returns).`
            : "Your plan stays on track with no required change."),
        ruleFired: meta.ruleFired,
        inputsSummary: `Event: ${event.type}, Month: ${meta.eventMonth}, Target today: ${formatINR(input.targetToday)}, Current saved: ${formatINR(input.currentSavings)}, Monthly: ${formatINR(input.monthlyContribution)}`,
        explainHeadline: explainData.headline,
        explainWhy: explainData.why,
        explainTradeoff: explainData.tradeoff,
        newAssumedDebtRate: newDebt,
        newAssumedSavingsRate: newSavings,
        pauseMonths: event.type === "INCOME_PAUSE" ? event.months : undefined,
      });

      setOpen(false);
      showToast(`Alert created: ${meta.label}`, "info");
      router.push("/home");
    } catch {
      showToast("Failed to trigger demo event.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleResetDemo = () => {
    loadDemoUser();
    setOpen(false);
    showToast("Demo reset to Aarav's clean Bike plan.", "success");
    router.push("/home");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Demo controls for judges"
        className="fixed right-3 bottom-[78px] z-40 inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border border-white/20 bg-ink px-3.5 py-2 text-[12px] font-semibold text-white shadow-[0_8px_22px_rgba(31,35,64,0.3)] transition-transform hover:scale-[1.03] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:right-[calc(50%-183px)]"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#38D3AD]" aria-hidden="true" />
        <span>Demo controls</span>
        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/90">
          Judges
        </span>
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Demo controls (for judges)"
        subtitle="Trigger real-world events or scrub simulated months"
      >
        <div className="space-y-4">
          <div className="rounded-[12px] bg-background p-3 space-y-2">
            <Slider
              label="Simulated month"
              value={activeMonth || 1}
              onChange={handleMonthChange}
              min={1}
              max={24}
              unit="mo"
              helperText="Months 19 and 22 trigger scheduled safety-shift approval alerts."
            />
          </div>

          <div className="space-y-2">
            {DEMO_EVENTS.map((meta) => (
              <SecondaryButton
                key={meta.id}
                loading={busyId === meta.id}
                loadingText="Running..."
                onClick={() => handleRunEvent(meta)}
              >
                {meta.label}
              </SecondaryButton>
            ))}
          </div>

          <div className="border-t border-[#F1F3F7] pt-3">
            <PrimaryButton
              leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
              onClick={handleResetDemo}
            >
              Reset demo
            </PrimaryButton>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
