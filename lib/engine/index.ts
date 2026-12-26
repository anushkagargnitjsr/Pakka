/**
 * Deterministic financial engine module.
 * All money math, projections, and allocations live strictly in TypeScript here.
 * (No LLM ever calculates, picks an allocation, or invents a number.)
 */

export { ASSET_CLASSES } from "@/lib/store/types";
export * from "./types";
export {
  DEFAULT_EQUITY_ASSUMED_RATE,
  DEFAULT_GOLD_ASSUMED_RATE,
  getAllocationForMonth,
  blendAnnualRatePct,
  getEngineWarnings,
  toStoreAllocation,
} from "./allocation";
export {
  DEFAULT_ASSUMED_RATES,
  MAX_SUPPORTED_HORIZON,
  computeTargetAtPurchase,
  roundUpToNext50,
  projectPath,
  requiredMonthly,
  earliestDate,
  classifyStatus,
} from "./core";
export { evaluateEvent } from "./events";
