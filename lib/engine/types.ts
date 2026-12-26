import type { Allocation, GoalStatus } from "@/lib/store/types";

export type IncomeStability = "stable" | "variable";
export type RiskComfort = "low" | "medium" | "high";

export interface AssumedRates {
  /** Annual assumed rate in percent, e.g. 3 means 3% p.a. */
  savings: number;
  /** Annual assumed rate in percent, e.g. 7 means 7% p.a. */
  debt: number;
  /** Optional assumed annual equity rate (only used for eligible 25-36 mo plans). */
  equity?: number;
  /** Optional assumed annual gold rate (gold defaults to 0% allocation). */
  gold?: number;
}

/** Percentage weights (0..100) summing to 100. */
export interface EngineAllocation {
  savings: number;
  debt: number;
  equity: number;
  gold: number;
}

export interface EngineInput {
  targetToday: number;
  horizonMonths: number;
  /** Annual price inflation in percent, e.g. 5 means 5% p.a. */
  priceInflationPct: number;
  /** Balance at `currentMonth` (start of simulation window). */
  currentSavings: number;
  monthlyContribution: number;
  monthlyCapacity: number;
  incomeStability: IncomeStability;
  riskComfort: RiskComfort;
  hasEmergencyFund: boolean;
  assumedRates: AssumedRates;
  /** Number of completed months so far (0 at plan start, 12 after year 1). */
  currentMonth: number;
}

export interface MonthSnapshot {
  /** 1-based month index from start of goal (1..horizonMonths). */
  month: number;
  monthsRemaining: number;
  openingBalance: number;
  contribution: number;
  allocation: EngineAllocation;
  annualRatePct: number;
  interestAccruedThisMonth: number;
  /** Uncredited interest accumulated since last credit event. */
  totalAccruedUncredited: number;
  interestCredited: number;
  /** Principal + any credited interest at end of month (matches annual compounding). */
  closingBalance: number;
  /** Economic value including uncredited accrued interest. */
  balanceWithAccrued: number;
}

export interface ProjectionResult {
  targetAmount: number;
  horizonMonths: number;
  startMonth: number;
  monthlyContribution: number;
  endingBalance: number;
  endingBalanceWithAccrued: number;
  /** Positive means shortfall (target - endingBalance); 0 or negative means surplus. */
  gap: number;
  shortfall: number;
  surplus: number;
  status: GoalStatus;
  totalContributed: number;
  totalInterestCredited: number;
  /** First month where balanceWithAccrued >= targetAmount, or null if not reached. */
  reachedMonth: number | null;
  warnings: string[];
  schedule: MonthSnapshot[];
}

export interface EarliestDateResult {
  achievable: boolean;
  earliestMonth: number | null;
  extraMonths: number;
  withinSupportedHorizon: boolean;
  targetAtEarliestMonth: number;
  projectedBalance: number;
}

export interface ProjectionOptions {
  /** Override final target amount directly (e.g. after price/tax event). */
  targetAmountOverride?: number;
  /** Force a fixed allocation across all months (useful for benchmarks/tests). */
  allocationOverride?: EngineAllocation;
  /** Uncredited interest carried into `currentMonth` (if continuing mid-year). */
  initialAccruedInterest?: number;
  /** 1-based months where contribution is skipped (set to 0). */
  skipMonths?: number[];
  /** Custom contribution per 1-based month. */
  contributionByMonth?: (month: number) => number;
  /** Custom assumed rates per 1-based month. */
  ratesByMonth?: (month: number) => AssumedRates;
}

export type PlanOptionKind =
  | "top_up_monthly"
  | "push_date"
  | "one_time_top_up"
  | "cheaper_item"
  | "optional_boost"
  | "move_to_savings_and_stop";

export interface PlanOption {
  id: string;
  kind: PlanOptionKind;
  title: string;
  detail: string;
  monthlyContribution?: number;
  horizonMonths?: number;
  extraMonths?: number;
  oneTimeTopUp?: number;
  newTargetToday?: number;
  newTargetAmount?: number;
  projectedBalance?: number;
  reachedMonth?: number | null;
}

export interface PlanSummary {
  targetAmount: number;
  horizonMonths: number;
  monthlyContribution: number;
  endingBalance: number;
  shortfall: number;
  surplus: number;
  status: GoalStatus;
  reachedMonth: number | null;
  allocationNow: EngineAllocation;
}

export type EngineEvent =
  | { type: "MARKET_DIP"; pct: number; effectiveMonth?: number }
  | { type: "MARKET_RALLY"; pct: number; effectiveMonth?: number }
  | {
      type: "PRICE_CHANGE";
      newTarget: number;
      /** True (default) when newTarget is already the purchase-date target. */
      isFinalTarget?: boolean;
      effectiveMonth?: number;
    }
  | {
      type: "RATE_CHANGE";
      newDebt: number;
      newSavings: number;
      effectiveMonth?: number;
    }
  | { type: "INCOME_RAISE"; pct: number; effectiveMonth?: number }
  | { type: "INCOME_PAUSE"; months: number; startMonth?: number }
  | { type: "TAX_CHANGE"; pricePct: number; effectiveMonth?: number };

export interface EventEvaluation {
  type: EngineEvent["type"];
  oldPlan: PlanSummary;
  newPlan: PlanSummary;
  /** Positive when short of target, 0 when on/above target. */
  gap: number;
  options: PlanOption[];
  doNothing: boolean;
  reasonCodes: string[];
}

export type { Allocation, GoalStatus };
