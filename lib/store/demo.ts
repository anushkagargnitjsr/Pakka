import {
  DEFAULT_ASSUMED_RATES,
  computeTargetAtPurchase,
  getAllocationForMonth,
  projectPath,
  requiredMonthly,
  toStoreAllocation,
  type EngineInput,
} from "@/lib/engine";
import type { PakkaState } from "./types";

export const STORE_VERSION = 1;
export const DEFAULT_SIMULATED_MONTH = "2026-12";

export function addMonthsToIsoMonth(isoMonth: string, monthsToAdd: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(isoMonth);
  const baseYear = match ? Number(match[1]) : 2026;
  const baseMonthIndex = match ? Number(match[2]) - 1 : 11;
  const total = baseYear * 12 + baseMonthIndex + monthsToAdd;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function createEmptyState(): PakkaState {
  return {
    version: STORE_VERSION,
    profile: null,
    goals: [],
    planVersions: [],
    activityLog: [],
    alerts: [],
    demoMonthNumber: 0,
    language: "en",
    currentMonth: DEFAULT_SIMULATED_MONTH,
  };
}

export function createDemoState(): PakkaState {
  const nowIso = "2026-12-27T00:00:00.000Z";
  const aaravGoalId = "goal-aarav-bike";

  const aaravEngineBase: EngineInput = {
    targetToday: 120000,
    horizonMonths: 24,
    priceInflationPct: 5,
    currentSavings: 40000,
    monthlyContribution: 0,
    monthlyCapacity: 5000,
    incomeStability: "stable",
    riskComfort: "medium",
    hasEmergencyFund: true,
    assumedRates: { ...DEFAULT_ASSUMED_RATES },
    currentMonth: 0,
  };

  const reqMonthly = requiredMonthly(aaravEngineBase);
  const aaravInput: EngineInput = {
    ...aaravEngineBase,
    monthlyContribution: reqMonthly,
  };
  const proj = projectPath(aaravInput);
  const targetAtPurchase = Math.round(
    computeTargetAtPurchase(120000, 24, 5)
  );
  const alloc = toStoreAllocation(
    getAllocationForMonth({
      monthsRemaining: 24,
      totalHorizonMonths: 24,
      incomeStability: "stable",
      riskComfort: "medium",
      hasEmergencyFund: true,
    })
  );

  return {
    version: STORE_VERSION,
    language: "en",
    currentMonth: DEFAULT_SIMULATED_MONTH,
    demoMonthNumber: 0,
    alerts: [],
    profile: {
      name: "Aarav Mehta",
      age: 24,
      yearsEarning: 1,
      monthlyIncome: 45000,
      monthlyFixedExpenses: 28000,
      emergencyBuffer: 60000,
      riskComfort: "balanced",
      payDay: 1,
      onboardingDone: true,
    },
    goals: [
      {
        id: aaravGoalId,
        name: "Bike",
        category: "vehicle",
        targetAmount: targetAtPurchase,
        currentSaved: 40000,
        horizonMonths: 24,
        targetMonth: addMonthsToIsoMonth(DEFAULT_SIMULATED_MONTH, 24),
        monthlyContribution: reqMonthly,
        priority: 1,
        status: proj.status,
        assumedAnnualReturnPct: DEFAULT_ASSUMED_RATES.debt,
        allocation: alloc,
        notes: "Demo goal: ₹1,20,000 today, 5% assumed price rise, 24 months.",
        targetToday: 120000,
        priceInflationPct: 5,
        monthlyCapacity: 5000,
        incomeStability: "stable",
        riskComfortEngine: "medium",
        hasEmergencyFund: true,
        pausedMonths: 0,
        approved: false,
        createdAt: "2026-12-01T09:00:00.000Z",
        updatedAt: nowIso,
      },
    ],
    planVersions: [
      {
        id: "plan-v1-aarav",
        version: 1,
        createdAt: "2026-12-01T09:10:00.000Z",
        simulatedMonth: DEFAULT_SIMULATED_MONTH,
        summary: `Demo plan for Bike: ₹${reqMonthly.toLocaleString("en-IN")}/month toward ₹${targetAtPurchase.toLocaleString("en-IN")} (assumed returns).`,
        reason: "Demo user loaded (Aarav)",
        approvedByUser: true,
        totalMonthlyContribution: reqMonthly,
        allocationsByGoal: {
          [aaravGoalId]: alloc,
        },
        assumedAnnualReturnByGoal: {
          [aaravGoalId]: DEFAULT_ASSUMED_RATES.debt,
        },
      },
    ],
    activityLog: [
      {
        id: "act-aarav-1",
        timestamp: nowIso,
        simulatedMonth: DEFAULT_SIMULATED_MONTH,
        type: "demo_loaded",
        title: "Demo plan loaded (Aarav)",
        detail: `Bike goal ₹1,20,000 today (₹${targetAtPurchase.toLocaleString("en-IN")} in 24 months) at ₹${reqMonthly.toLocaleString("en-IN")}/month (simulation only).`,
        goalId: aaravGoalId,
        amount: reqMonthly,
      },
    ],
  };
}
