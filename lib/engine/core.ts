import {
  blendAnnualRatePct,
  getAllocationForMonth,
  getEngineWarnings,
} from "./allocation";
import type {
  EarliestDateResult,
  EngineInput,
  GoalStatus,
  MonthSnapshot,
  ProjectionOptions,
  ProjectionResult,
} from "./types";

export const DEFAULT_ASSUMED_RATES = {
  savings: 3,
  debt: 7,
} as const;

export const MAX_SUPPORTED_HORIZON = 36;

/**
 * Target at purchase = targetToday * (1 + inflation)^(months / 12)
 */
export function computeTargetAtPurchase(
  targetToday: number,
  horizonMonths: number,
  priceInflationPct: number
): number {
  if (targetToday <= 0) return 0;
  if (horizonMonths <= 0) return targetToday;
  const rate = priceInflationPct / 100;
  return targetToday * Math.pow(1 + rate, horizonMonths / 12);
}

/**
 * Round up to the next Rs 50 (e.g. 3401 -> 3450, 3450 -> 3450).
 */
export function roundUpToNext50(amount: number): number {
  if (amount <= 0) return 0;
  const epsilonAdjusted = amount - 1e-9;
  return Math.ceil(epsilonAdjusted / 50) * 50;
}

function classifyStatus(
  endingBalance: number,
  targetAmount: number,
  requiredMonthlyForGoal: number,
  currentMonthly: number
): GoalStatus {
  if (endingBalance >= targetAmount - 0.5) return "on_track";
  const pctShort = targetAmount > 0 ? (targetAmount - endingBalance) / targetAmount : 0;
  if (pctShort <= 0.05 || requiredMonthlyForGoal - currentMonthly <= 500) {
    return "needs_attention";
  }
  return "off_track";
}

/**
 * Deterministic monthly projection with annual compounding:
 * - End-of-month contributions
 * - Each month, interest accrues at annualRate / 12 on the opening balance
 * - Accrued interest is credited only at months 12, 24, 36 and the final month
 */
export function projectPath(
  input: EngineInput,
  options: ProjectionOptions = {}
): ProjectionResult {
  const startMonth = Math.max(0, Math.floor(input.currentMonth));
  const horizonMonths = Math.max(0, Math.floor(input.horizonMonths));
  const targetAmount =
    options.targetAmountOverride !== undefined
      ? options.targetAmountOverride
      : computeTargetAtPurchase(
          input.targetToday,
          horizonMonths,
          input.priceInflationPct
        );

  const skipSet = new Set(options.skipMonths ?? []);
  const warnings = getEngineWarnings(input);
  const schedule: MonthSnapshot[] = [];

  let balance = input.currentSavings;
  let accrued = options.initialAccruedInterest ?? 0;
  let totalContributed = 0;
  let totalInterestCredited = 0;
  let reachedMonth: number | null =
    balance + accrued >= targetAmount ? startMonth : null;

  for (let month = startMonth + 1; month <= horizonMonths; month++) {
    const monthsRemaining = horizonMonths - month + 1;
    const openingBalance = balance;

    const allocation =
      options.allocationOverride ??
      getAllocationForMonth({
        monthsRemaining,
        totalHorizonMonths: horizonMonths,
        incomeStability: input.incomeStability,
        riskComfort: input.riskComfort,
        hasEmergencyFund: input.hasEmergencyFund,
      });

    const rates = options.ratesByMonth
      ? options.ratesByMonth(month)
      : input.assumedRates;
    const annualRatePct = blendAnnualRatePct(allocation, rates);

    const interestAccruedThisMonth = openingBalance * (annualRatePct / 100 / 12);
    accrued += interestAccruedThisMonth;

    const baseContribution = options.contributionByMonth
      ? options.contributionByMonth(month)
      : input.monthlyContribution;
    const contribution = skipSet.has(month) ? 0 : Math.max(0, baseContribution);

    balance = openingBalance + contribution;
    totalContributed += contribution;

    const shouldCredit = month % 12 === 0 || month === horizonMonths;
    let interestCredited = 0;
    if (shouldCredit) {
      interestCredited = accrued;
      balance += accrued;
      totalInterestCredited += accrued;
      accrued = 0;
    }

    const balanceWithAccrued = balance + accrued;
    if (reachedMonth === null && balanceWithAccrued >= targetAmount - 1e-6) {
      reachedMonth = month;
    }

    schedule.push({
      month,
      monthsRemaining,
      openingBalance,
      contribution,
      allocation,
      annualRatePct,
      interestAccruedThisMonth,
      totalAccruedUncredited: accrued,
      interestCredited,
      closingBalance: balance,
      balanceWithAccrued,
    });
  }

  const endingBalance = balance;
  const endingBalanceWithAccrued = balance + accrued;
  const rawGap = targetAmount - endingBalance;
  const shortfall = rawGap > 0 ? rawGap : 0;
  const surplus = rawGap < 0 ? -rawGap : 0;

  let status: GoalStatus = "on_track";
  if (shortfall > 0.5) {
    const pctShort = targetAmount > 0 ? shortfall / targetAmount : 0;
    status = pctShort <= 0.05 ? "needs_attention" : "off_track";
  }

  return {
    targetAmount,
    horizonMonths,
    startMonth,
    monthlyContribution: input.monthlyContribution,
    endingBalance,
    endingBalanceWithAccrued,
    gap: rawGap,
    shortfall,
    surplus,
    status,
    totalContributed,
    totalInterestCredited,
    reachedMonth,
    warnings,
    schedule,
  };
}

/**
 * Computes the minimum monthly contribution (rounded UP to the next Rs 50)
 * needed to reach the purchase target by `horizonMonths`.
 */
export function requiredMonthly(
  input: EngineInput,
  options: ProjectionOptions = {}
): number {
  const targetAmount =
    options.targetAmountOverride !== undefined
      ? options.targetAmountOverride
      : computeTargetAtPurchase(
          input.targetToday,
          input.horizonMonths,
          input.priceInflationPct
        );

  const remainingMonths = Math.max(
    0,
    Math.floor(input.horizonMonths) - Math.max(0, Math.floor(input.currentMonth))
  );

  // Check if ₹0 already reaches the target
  const zeroProj = projectPath(
    { ...input, monthlyContribution: 0 },
    { ...options, targetAmountOverride: targetAmount, contributionByMonth: undefined }
  );
  if (zeroProj.endingBalance >= targetAmount - 1e-6) return 0;
  if (remainingMonths === 0) return roundUpToNext50(targetAmount - input.currentSavings);

  // Upper bound without interest, rounded up to ₹50
  const maxContribution = roundUpToNext50(
    Math.max(50, (targetAmount - input.currentSavings) / Math.max(1, remainingMonths)) + 500
  );

  let lowStep = 0;
  let highStep = Math.ceil(maxContribution / 50);

  // Ensure highStep is actually sufficient (e.g. if many months are skipped)
  while (
    projectPath(
      { ...input, monthlyContribution: highStep * 50 },
      { ...options, targetAmountOverride: targetAmount, contributionByMonth: undefined }
    ).endingBalance < targetAmount
  ) {
    highStep *= 2;
    if (highStep > 1_000_000) break;
  }

  while (lowStep < highStep) {
    const midStep = Math.floor((lowStep + highStep) / 2);
    const proj = projectPath(
      { ...input, monthlyContribution: midStep * 50 },
      { ...options, targetAmountOverride: targetAmount, contributionByMonth: undefined }
    );
    if (proj.endingBalance >= targetAmount) {
      highStep = midStep;
    } else {
      lowStep = midStep + 1;
    }
  }

  return lowStep * 50;
}

/**
 * Finds the earliest month where contributing `monthlyCapacity` per month
 * reaches the inflation-adjusted purchase target.
 */
export function earliestDate(
  input: EngineInput,
  options: Omit<ProjectionOptions, "targetAmountOverride"> & {
    fixedTargetAmount?: number;
    maxSearchMonths?: number;
  } = {}
): EarliestDateResult {
  const maxSearch = options.maxSearchMonths ?? 60;
  const startMonth = Math.max(0, Math.floor(input.currentMonth));
  const minHorizon = Math.max(startMonth + 1, Math.floor(input.horizonMonths));

  for (let candidateHorizon = minHorizon; candidateHorizon <= maxSearch; candidateHorizon++) {
    const targetAmount =
      options.fixedTargetAmount !== undefined
        ? options.fixedTargetAmount
        : computeTargetAtPurchase(
            input.targetToday,
            candidateHorizon,
            input.priceInflationPct
          );

    const proj = projectPath(
      {
        ...input,
        horizonMonths: candidateHorizon,
        monthlyContribution: Math.max(0, input.monthlyCapacity),
      },
      { ...options, targetAmountOverride: targetAmount }
    );

    if (proj.endingBalance >= targetAmount - 1e-6) {
      return {
        achievable: true,
        earliestMonth: candidateHorizon,
        extraMonths: candidateHorizon - input.horizonMonths,
        withinSupportedHorizon: candidateHorizon <= MAX_SUPPORTED_HORIZON,
        targetAtEarliestMonth: targetAmount,
        projectedBalance: proj.endingBalance,
      };
    }
  }

  const fallbackTarget =
    options.fixedTargetAmount !== undefined
      ? options.fixedTargetAmount
      : computeTargetAtPurchase(
          input.targetToday,
          maxSearch,
          input.priceInflationPct
        );
  const fallbackProj = projectPath(
    {
      ...input,
      horizonMonths: maxSearch,
      monthlyContribution: Math.max(0, input.monthlyCapacity),
    },
    { ...options, targetAmountOverride: fallbackTarget }
  );

  return {
    achievable: false,
    earliestMonth: null,
    extraMonths: 0,
    withinSupportedHorizon: false,
    targetAtEarliestMonth: fallbackTarget,
    projectedBalance: fallbackProj.endingBalance,
  };
}

export { classifyStatus };
