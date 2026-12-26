import { NextResponse } from "next/server";
import { PlanRequestSchema, apiError, parseJsonBody } from "@/lib/ai";
import {
  DEFAULT_ASSUMED_RATES,
  computeTargetAtPurchase,
  earliestDate,
  getAllocationForMonth,
  getEngineWarnings,
  projectPath,
  requiredMonthly,
  toStoreAllocation,
  type EngineInput,
} from "@/lib/engine";

export async function POST(request: Request) {
  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = PlanRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Invalid plan request.",
      parsed.error.flatten()
    );
  }

  const { profile, goal } = parsed.data;
  const assumedRates = goal.assumedRates ?? { ...DEFAULT_ASSUMED_RATES };

  const baseInput: EngineInput = {
    targetToday: goal.targetToday,
    horizonMonths: goal.horizonMonths,
    priceInflationPct: goal.priceInflationPct,
    currentSavings: goal.currentSavings,
    monthlyContribution: goal.monthlyContribution ?? 0,
    monthlyCapacity: profile.monthlyCapacity,
    incomeStability: profile.incomeStability,
    riskComfort: profile.riskComfort,
    hasEmergencyFund: profile.hasEmergencyFund,
    assumedRates,
    currentMonth: goal.currentMonth,
  };

  const targetAmount = computeTargetAtPurchase(
    baseInput.targetToday,
    baseInput.horizonMonths,
    baseInput.priceInflationPct
  );

  const recommendedMonthly = requiredMonthly(baseInput);
  const chosenMonthly =
    goal.monthlyContribution !== undefined
      ? goal.monthlyContribution
      : recommendedMonthly;

  const finalInput: EngineInput = {
    ...baseInput,
    monthlyContribution: chosenMonthly,
  };

  const projection = projectPath(finalInput);
  const remainingNow = Math.max(
    1,
    finalInput.horizonMonths - finalInput.currentMonth
  );
  const allocationNow = getAllocationForMonth({
    monthsRemaining: remainingNow,
    totalHorizonMonths: finalInput.horizonMonths,
    incomeStability: finalInput.incomeStability,
    riskComfort: finalInput.riskComfort,
    hasEmergencyFund: finalInput.hasEmergencyFund,
  });

  const capacityTooLow = recommendedMonthly > profile.monthlyCapacity;
  const earliest = capacityTooLow ? earliestDate(finalInput) : null;
  const warnings = getEngineWarnings(finalInput);

  return NextResponse.json({
    goalName: goal.name ?? "Goal",
    category: goal.category ?? "other",
    targetToday: goal.targetToday,
    targetAmount,
    horizonMonths: goal.horizonMonths,
    priceInflationPct: goal.priceInflationPct,
    assumedRates,
    returnsLabel: "assumed",
    requiredMonthly: recommendedMonthly,
    monthlyContribution: chosenMonthly,
    monthlyCapacity: profile.monthlyCapacity,
    capacityTooLow,
    earliestDate: earliest,
    allocationNow,
    allocationDisplay: toStoreAllocation(allocationNow),
    warnings,
    projection,
    input: finalInput,
  });
}
