import { getAllocationForMonth } from "./allocation";
import {
  computeTargetAtPurchase,
  earliestDate,
  projectPath,
  requiredMonthly,
  roundUpToNext50,
} from "./core";
import type {
  AssumedRates,
  EngineEvent,
  EngineInput,
  EventEvaluation,
  PlanOption,
  PlanSummary,
  ProjectionOptions,
  ProjectionResult,
} from "./types";

function toPlanSummary(
  input: EngineInput,
  proj: ProjectionResult,
  allocationNowOverride?: ReturnType<typeof getAllocationForMonth>
): PlanSummary {
  const nextMonthsRemaining = Math.max(1, proj.horizonMonths - proj.startMonth);
  const allocationNow =
    allocationNowOverride ??
    getAllocationForMonth({
      monthsRemaining: nextMonthsRemaining,
      totalHorizonMonths: proj.horizonMonths,
      incomeStability: input.incomeStability,
      riskComfort: input.riskComfort,
      hasEmergencyFund: input.hasEmergencyFund,
    });

  return {
    targetAmount: proj.targetAmount,
    horizonMonths: proj.horizonMonths,
    monthlyContribution: proj.monthlyContribution,
    endingBalance: proj.endingBalance,
    shortfall: proj.shortfall,
    surplus: proj.surplus,
    status: proj.status,
    reachedMonth: proj.reachedMonth,
    allocationNow,
  };
}

function getSnapshotStateAtMonth(
  input: EngineInput,
  targetCompletedMonth: number,
  options: ProjectionOptions = {}
): { balance: number; accrued: number } {
  const clamped = Math.max(input.currentMonth, Math.floor(targetCompletedMonth));
  if (clamped <= input.currentMonth) {
    return {
      balance: input.currentSavings,
      accrued: options.initialAccruedInterest ?? 0,
    };
  }
  const full = projectPath(input, options);
  const row = full.schedule.find((r) => r.month === clamped);
  if (!row) {
    return {
      balance: full.endingBalance,
      accrued: 0,
    };
  }
  return {
    balance: row.closingBalance,
    accrued: row.totalAccruedUncredited,
  };
}

/**
 * Strictly ordered gap-recovery options.
 * Order:
 *  1. Top up monthly
 *  2. Push the date
 *  3. One-time top-up
 *  4. Choose a cheaper item
 * Never offers "add equity to catch up".
 */
function buildGapOptions(
  input: EngineInput,
  newProj: ProjectionResult,
  projOptions: ProjectionOptions = {},
  fixedTargetAmount?: number
): PlanOption[] {
  if (newProj.shortfall <= 0.5) return [];

  const options: PlanOption[] = [];
  const target = newProj.targetAmount;

  // 1. Top up monthly
  const reqMonthly = requiredMonthly(input, {
    ...projOptions,
    targetAmountOverride: target,
  });
  const topUpProj = projectPath(
    { ...input, monthlyContribution: reqMonthly },
    { ...projOptions, targetAmountOverride: target }
  );
  const diffMonthly = Math.max(0, reqMonthly - input.monthlyContribution);
  options.push({
    id: "opt-top-up-monthly",
    kind: "top_up_monthly",
    title: `Top up to ₹${reqMonthly.toLocaleString("en-IN")}/month`,
    detail:
      diffMonthly > 0
        ? `Add ₹${diffMonthly.toLocaleString("en-IN")}/month from month ${input.currentMonth + 1} to reach the target on time.`
        : `Set monthly contribution to ₹${reqMonthly.toLocaleString("en-IN")} to reach the target.`,
    monthlyContribution: reqMonthly,
    projectedBalance: topUpProj.endingBalance,
    reachedMonth: topUpProj.reachedMonth,
  });

  // 2. Push the date
  const pushed = earliestDate(
    { ...input, monthlyCapacity: Math.max(0, input.monthlyContribution) },
    {
      ...projOptions,
      fixedTargetAmount,
      maxSearchMonths: 60,
    }
  );
  if (pushed.achievable && pushed.earliestMonth !== null) {
    options.push({
      id: "opt-push-date",
      kind: "push_date",
      title: `Push target date to month ${pushed.earliestMonth}`,
      detail: `Keep ₹${input.monthlyContribution.toLocaleString("en-IN")}/month and extend by ${pushed.extraMonths} month${pushed.extraMonths === 1 ? "" : "s"}.`,
      horizonMonths: pushed.earliestMonth,
      extraMonths: pushed.extraMonths,
      newTargetAmount: pushed.targetAtEarliestMonth,
      projectedBalance: pushed.projectedBalance,
    });
  } else {
    options.push({
      id: "opt-push-date",
      kind: "push_date",
      title: "Extend your target date",
      detail:
        "Even up to 60 months, current monthly saving needs a higher contribution or smaller target.",
      horizonMonths: input.horizonMonths + 6,
      extraMonths: 6,
    });
  }

  // 3. One-time top-up (binary search minimum lump sum at currentMonth rounded up to ₹50)
  let low = 0;
  let high = Math.ceil(Math.max(newProj.shortfall, 50) / 50);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const testProj = projectPath(
      { ...input, currentSavings: input.currentSavings + mid * 50 },
      { ...projOptions, targetAmountOverride: target }
    );
    if (testProj.endingBalance >= target) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  const oneTime = low * 50;
  options.push({
    id: "opt-one-time-top-up",
    kind: "one_time_top_up",
    title: `Add a one-time top-up of ₹${oneTime.toLocaleString("en-IN")}`,
    detail: `Keep your current monthly amount by adding ₹${oneTime.toLocaleString("en-IN")} now.`,
    oneTimeTopUp: oneTime,
  });

  // 4. Choose a cheaper item (matches what current plan can afford)
  const inflationFactor =
    input.horizonMonths > 0
      ? Math.pow(1 + input.priceInflationPct / 100, input.horizonMonths / 12)
      : 1;
  const affordableFinal = Math.max(0, Math.floor(newProj.endingBalance));
  const affordableToday = Math.floor(affordableFinal / inflationFactor / 100) * 100;
  options.push({
    id: "opt-cheaper-item",
    kind: "cheaper_item",
    title: `Choose an item around ₹${affordableToday.toLocaleString("en-IN")} today`,
    detail: `Your current plan builds about ₹${affordableFinal.toLocaleString("en-IN")} by month ${input.horizonMonths} (assumed returns).`,
    newTargetToday: affordableToday,
    newTargetAmount: affordableFinal,
    projectedBalance: newProj.endingBalance,
  });

  return options;
}

/**
 * Evaluates a real-world or macro event deterministically.
 * Never adds equity to catch up; never forces redemption.
 */
export function evaluateEvent(
  input: EngineInput,
  event: EngineEvent
): EventEvaluation {
  const oldProj = projectPath(input);
  const oldPlan = toPlanSummary(input, oldProj);
  const reasonCodes: string[] = [];

  if (!input.hasEmergencyFund) {
    reasonCodes.push("NO_EMERGENCY_FUND");
  }

  switch (event.type) {
    case "MARKET_DIP": {
      const effectiveMonth = event.effectiveMonth ?? input.currentMonth + 1;
      const monthsRemaining = Math.max(1, input.horizonMonths - effectiveMonth + 1);
      const alloc = getAllocationForMonth({
        monthsRemaining,
        totalHorizonMonths: input.horizonMonths,
        incomeStability: input.incomeStability,
        riskComfort: input.riskComfort,
        hasEmergencyFund: input.hasEmergencyFund,
      });

      if (alloc.equity === 0) {
        reasonCodes.push("NO_EQUITY_EXPOSURE", "ZERO_IMPACT_HOLD_PLAN");
        return {
          type: event.type,
          oldPlan,
          newPlan: oldPlan,
          gap: Math.max(0, oldProj.shortfall),
          options: [],
          doNothing: true,
          reasonCodes,
        };
      }

      const dipFraction = Math.min(1, Math.max(0, Math.abs(event.pct) / 100));
      const equityLoss = input.currentSavings * (alloc.equity / 100) * dipFraction;
      const adjustedInput: EngineInput = {
        ...input,
        currentSavings: Math.max(0, input.currentSavings - equityLoss),
      };
      const newProj = projectPath(adjustedInput);
      const newPlan = toPlanSummary(adjustedInput, newProj);
      const options = buildGapOptions(adjustedInput, newProj);
      reasonCodes.push("EQUITY_DIP_APPLIED", newProj.shortfall > 0.5 ? "GAP_CREATED" : "STILL_ON_TRACK");
      return {
        type: event.type,
        oldPlan,
        newPlan,
        gap: Math.max(0, newProj.shortfall),
        options,
        doNothing: newProj.shortfall <= 0.5,
        reasonCodes,
      };
    }

    case "MARKET_RALLY": {
      const effectiveMonth = event.effectiveMonth ?? input.currentMonth + 1;
      const monthsRemaining = Math.max(1, input.horizonMonths - effectiveMonth + 1);
      const alloc = getAllocationForMonth({
        monthsRemaining,
        totalHorizonMonths: input.horizonMonths,
        incomeStability: input.incomeStability,
        riskComfort: input.riskComfort,
        hasEmergencyFund: input.hasEmergencyFund,
      });

      const rallyFraction = Math.max(0, event.pct / 100);
      const equityGain =
        alloc.equity > 0
          ? input.currentSavings * (alloc.equity / 100) * rallyFraction
          : 0;
      const adjustedInput: EngineInput = {
        ...input,
        currentSavings: input.currentSavings + equityGain,
      };
      const newProj = projectPath(adjustedInput);
      const newPlan = toPlanSummary(adjustedInput, newProj);
      const targetRemaining = newProj.targetAmount;
      const coveredNow = adjustedInput.currentSavings >= targetRemaining;

      reasonCodes.push("NO_EQUITY_ADDED");
      if (alloc.equity === 0) reasonCodes.push("NO_EQUITY_EXPOSURE");

      if (coveredNow) {
        reasonCodes.push("TARGET_COVERED_LOCK_IN_SAVINGS");
        return {
          type: event.type,
          oldPlan,
          newPlan,
          gap: 0,
          options: [
            {
              id: "opt-lock-in-savings",
              kind: "move_to_savings_and_stop",
              title: "Move all to Savings and stop contributions",
              detail:
                "Your current balance already covers the remaining target. Protect it in Savings and pause monthly contributions.",
              monthlyContribution: 0,
              projectedBalance: adjustedInput.currentSavings,
            },
          ],
          doNothing: false,
          reasonCodes,
        };
      }

      reasonCodes.push("STAY_THE_COURSE");
      return {
        type: event.type,
        oldPlan,
        newPlan,
        gap: Math.max(0, newProj.shortfall),
        options: [],
        doNothing: true,
        reasonCodes,
      };
    }

    case "PRICE_CHANGE": {
      const effectiveCompletedMonth =
        event.effectiveMonth !== undefined
          ? Math.max(input.currentMonth, event.effectiveMonth - 1)
          : input.currentMonth;
      const atEffective = getSnapshotStateAtMonth(input, effectiveCompletedMonth);
      const newTargetAmount =
        event.isFinalTarget === false
          ? computeTargetAtPurchase(
              event.newTarget,
              input.horizonMonths,
              input.priceInflationPct
            )
          : event.newTarget;

      const recomputeInput: EngineInput = {
        ...input,
        currentMonth: effectiveCompletedMonth,
        currentSavings: atEffective.balance,
      };
      const projOptions: ProjectionOptions = {
        targetAmountOverride: newTargetAmount,
        initialAccruedInterest: atEffective.accrued,
      };
      const newProj = projectPath(recomputeInput, projOptions);
      const newPlan = toPlanSummary(recomputeInput, newProj);
      const options = buildGapOptions(
        recomputeInput,
        newProj,
        { initialAccruedInterest: atEffective.accrued },
        newTargetAmount
      );

      reasonCodes.push(
        newTargetAmount > oldProj.targetAmount
          ? "TARGET_PRICE_INCREASED"
          : newTargetAmount < oldProj.targetAmount
            ? "TARGET_PRICE_DECREASED"
            : "TARGET_PRICE_UNCHANGED"
      );

      return {
        type: event.type,
        oldPlan,
        newPlan,
        gap: Math.max(0, newProj.shortfall),
        options,
        doNothing: newProj.shortfall <= 0.5,
        reasonCodes,
      };
    }

    case "RATE_CHANGE": {
      const effectiveMonth = event.effectiveMonth ?? input.currentMonth + 1;
      const newRates: AssumedRates = {
        ...input.assumedRates,
        debt: event.newDebt,
        savings: event.newSavings,
      };
      const ratesByMonth = (month: number): AssumedRates =>
        month >= effectiveMonth ? newRates : input.assumedRates;

      const newProj = projectPath(input, { ratesByMonth });
      const newPlan = toPlanSummary(input, newProj);

      // Build recovery options starting from the effective change point (or currentMonth if earlier)
      const optionsStartCompleted = Math.max(
        input.currentMonth,
        effectiveMonth - 1
      );
      const stateAtChange = getSnapshotStateAtMonth(input, optionsStartCompleted);
      const recoveryInput: EngineInput = {
        ...input,
        currentMonth: optionsStartCompleted,
        currentSavings: stateAtChange.balance,
        assumedRates: newRates,
      };
      const recoveryProj = projectPath(recoveryInput, {
        initialAccruedInterest: stateAtChange.accrued,
        targetAmountOverride: newProj.targetAmount,
      });
      const options = buildGapOptions(
        recoveryInput,
        recoveryProj,
        { initialAccruedInterest: stateAtChange.accrued },
        newProj.targetAmount
      );

      reasonCodes.push("ASSUMED_RATES_UPDATED");
      if (newProj.shortfall > 0.5) reasonCodes.push("SHORTFALL_AFTER_RATE_CHANGE");

      return {
        type: event.type,
        oldPlan,
        newPlan,
        gap: Math.max(0, newProj.shortfall),
        options,
        doNothing: newProj.shortfall <= 0.5,
        reasonCodes,
      };
    }

    case "INCOME_RAISE": {
      const effectiveMonth = event.effectiveMonth ?? input.currentMonth + 1;
      const boostedContribution = Math.round(
        input.monthlyContribution * (1 + Math.max(0, event.pct) / 100)
      );
      const boostedProj = projectPath(input, {
        contributionByMonth: (month) =>
          month >= effectiveMonth ? boostedContribution : input.monthlyContribution,
      });
      const newPlan = toPlanSummary(input, boostedProj);

      reasonCodes.push("OPTIONAL_RAISE_BOOST");
      if (
        boostedProj.reachedMonth !== null &&
        boostedProj.reachedMonth < input.horizonMonths
      ) {
        reasonCodes.push("REACHES_TARGET_EARLY");
      }

      return {
        type: event.type,
        oldPlan,
        newPlan,
        gap: Math.max(0, boostedProj.shortfall),
        options: [
          {
            id: "opt-raise-boost",
            kind: "optional_boost",
            title: `Optional: increase to ₹${boostedContribution.toLocaleString("en-IN")}/month`,
            detail:
              boostedProj.reachedMonth !== null
                ? `Putting your ${event.pct}% raise toward this goal reaches the target by month ${boostedProj.reachedMonth}.`
                : `Putting your ${event.pct}% raise toward this goal lifts your ending balance to ₹${Math.round(boostedProj.endingBalance).toLocaleString("en-IN")}.`,
            monthlyContribution: boostedContribution,
            reachedMonth: boostedProj.reachedMonth,
            projectedBalance: boostedProj.endingBalance,
          },
        ],
        doNothing: true,
        reasonCodes,
      };
    }

    case "INCOME_PAUSE": {
      const pauseStart = event.startMonth ?? input.currentMonth + 1;
      const pauseCount = Math.max(0, Math.floor(event.months));
      const skipMonths: number[] = [];
      for (let i = 0; i < pauseCount; i++) {
        skipMonths.push(pauseStart + i);
      }

      const pausedProj = projectPath(input, { skipMonths });
      const newPlan = toPlanSummary(input, pausedProj);

      // Recompute from the first month after the pause ends — never force a redemption.
      const afterPauseCompleted = Math.min(
        input.horizonMonths,
        pauseStart + pauseCount - 1
      );
      const stateAfterPause = getSnapshotStateAtMonth(input, afterPauseCompleted, {
        skipMonths,
      });
      const resumeInput: EngineInput = {
        ...input,
        currentMonth: afterPauseCompleted,
        currentSavings: stateAfterPause.balance,
      };
      const resumeOptions: ProjectionOptions = {
        initialAccruedInterest: stateAfterPause.accrued,
        targetAmountOverride: oldProj.targetAmount,
      };
      const resumeProj = projectPath(resumeInput, resumeOptions);
      const options = buildGapOptions(
        resumeInput,
        resumeProj,
        { initialAccruedInterest: stateAfterPause.accrued },
        oldProj.targetAmount
      );

      reasonCodes.push("CONTRIBUTION_PAUSED", "NO_FORCED_REDEMPTION");
      if (pausedProj.shortfall > 0.5) reasonCodes.push("GAP_AFTER_PAUSE");

      return {
        type: event.type,
        oldPlan,
        newPlan,
        gap: Math.max(0, pausedProj.shortfall),
        options,
        doNothing: pausedProj.shortfall <= 0.5,
        reasonCodes,
      };
    }

    case "TAX_CHANGE": {
      const effectiveCompletedMonth =
        event.effectiveMonth !== undefined
          ? Math.max(input.currentMonth, event.effectiveMonth - 1)
          : input.currentMonth;
      const atEffective = getSnapshotStateAtMonth(input, effectiveCompletedMonth);
      const multiplier = 1 + event.pricePct / 100;
      const newTargetAmount = Math.round(oldProj.targetAmount * multiplier);

      const recomputeInput: EngineInput = {
        ...input,
        currentMonth: effectiveCompletedMonth,
        currentSavings: atEffective.balance,
      };
      const newProj = projectPath(recomputeInput, {
        targetAmountOverride: newTargetAmount,
        initialAccruedInterest: atEffective.accrued,
      });
      const newPlan = toPlanSummary(recomputeInput, newProj);
      const options = buildGapOptions(
        recomputeInput,
        newProj,
        { initialAccruedInterest: atEffective.accrued },
        newTargetAmount
      );

      reasonCodes.push(
        "TWO_WHEELER_TAX_CHANGE",
        event.pricePct > 0
          ? "ON_ROAD_PRICE_UP"
          : event.pricePct < 0
            ? "ON_ROAD_PRICE_DOWN"
            : "ON_ROAD_PRICE_UNCHANGED"
      );

      return {
        type: event.type,
        oldPlan,
        newPlan,
        gap: Math.max(0, newProj.shortfall),
        options,
        doNothing: newProj.shortfall <= 0.5,
        reasonCodes,
      };
    }
  }
}

export { roundUpToNext50 };
