import type { Allocation } from "@/lib/store/types";
import type {
  AssumedRates,
  EngineAllocation,
  EngineInput,
  IncomeStability,
  RiskComfort,
} from "./types";

export const DEFAULT_EQUITY_ASSUMED_RATE = 10;
export const DEFAULT_GOLD_ASSUMED_RATE = 6;

export interface AllocationRuleInput {
  monthsRemaining: number;
  totalHorizonMonths: number;
  incomeStability: IncomeStability;
  riskComfort: RiskComfort;
  hasEmergencyFund: boolean;
}

/**
 * Deterministic glide-path allocation rules by months remaining:
 * - More than 6 months: 100% debt
 * - 4 to 6 months: 50% debt, 50% savings
 * - 3 or fewer months: 100% savings
 * - Equity is 0% when horizon <= 24 months or when <= 18 months remain
 * - For 25..36 month horizons, up to 20% equity ONLY if riskComfort = high,
 *   incomeStability = stable, and hasEmergencyFund = true (and > 18 mo remain)
 * - Gold is 0% by default (price can fall close to the target date)
 */
export function getAllocationForMonth({
  monthsRemaining,
  totalHorizonMonths,
  incomeStability,
  riskComfort,
  hasEmergencyFund,
}: AllocationRuleInput): EngineAllocation {
  if (monthsRemaining <= 3) {
    return { savings: 100, debt: 0, equity: 0, gold: 0 };
  }

  if (monthsRemaining <= 6) {
    return { savings: 50, debt: 50, equity: 0, gold: 0 };
  }

  const equityEligible =
    totalHorizonMonths >= 25 &&
    totalHorizonMonths <= 36 &&
    monthsRemaining > 18 &&
    riskComfort === "high" &&
    incomeStability === "stable" &&
    hasEmergencyFund;

  if (equityEligible) {
    return { savings: 0, debt: 80, equity: 20, gold: 0 };
  }

  return { savings: 0, debt: 100, equity: 0, gold: 0 };
}

export function blendAnnualRatePct(
  allocation: EngineAllocation,
  rates: AssumedRates
): number {
  const equityRate = rates.equity ?? DEFAULT_EQUITY_ASSUMED_RATE;
  const goldRate = rates.gold ?? DEFAULT_GOLD_ASSUMED_RATE;
  return (
    (allocation.savings * rates.savings +
      allocation.debt * rates.debt +
      allocation.equity * equityRate +
      allocation.gold * goldRate) /
    100
  );
}

export function getEngineWarnings(input: Pick<EngineInput, "hasEmergencyFund">): string[] {
  const warnings: string[] = [];
  if (!input.hasEmergencyFund) {
    warnings.push(
      "No emergency fund yet. Consider building a basic emergency buffer before committing to this goal."
    );
  }
  return warnings;
}

export function toStoreAllocation(allocation: EngineAllocation): Allocation {
  return {
    Savings: allocation.savings,
    "Debt fund": allocation.debt,
    "Equity fund": allocation.equity,
    Gold: allocation.gold,
  };
}
