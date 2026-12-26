export type AssetClass = "Savings" | "Debt fund" | "Equity fund" | "Gold";

export const ASSET_CLASSES: AssetClass[] = [
  "Savings",
  "Debt fund",
  "Equity fund",
  "Gold",
];

export type Allocation = Record<AssetClass, number>;

export type GoalStatus = "on_track" | "needs_attention" | "off_track";

export type AppLanguage = "en" | "hi" | "hi-en";

export type RiskComfort = "cautious" | "balanced" | "growth";

export type GoalCategory =
  | "emergency"
  | "travel"
  | "gadget"
  | "education"
  | "wedding"
  | "vehicle"
  | "relocation"
  | "other";

export interface UserProfile {
  name: string;
  age: number;
  yearsEarning: number;
  monthlyIncome: number;
  monthlyFixedExpenses: number;
  emergencyBuffer: number;
  riskComfort: RiskComfort;
  payDay: number;
  onboardingDone: boolean;
}

export interface Goal {
  id: string;
  name: string;
  category: GoalCategory;
  targetAmount: number;
  currentSaved: number;
  horizonMonths: number;
  targetMonth: string; // YYYY-MM
  monthlyContribution: number;
  priority: number; // 1 = highest
  status: GoalStatus;
  /** Always presented with "assumed" label in UI. */
  assumedAnnualReturnPct: number;
  allocation: Allocation;
  notes?: string;
  /** Optional deterministic engine metadata persisted for multi-goal recalculations. */
  targetToday?: number;
  priceInflationPct?: number;
  monthlyCapacity?: number;
  incomeStability?: "stable" | "variable";
  riskComfortEngine?: "low" | "medium" | "high";
  hasEmergencyFund?: boolean;
  pausedMonths?: number;
  approved?: boolean;
  assumedDebtRatePct?: number;
  assumedSavingsRatePct?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlanVersion {
  id: string;
  version: number;
  createdAt: string;
  simulatedMonth: string; // YYYY-MM
  summary: string;
  reason: string;
  approvedByUser: boolean;
  totalMonthlyContribution: number;
  allocationsByGoal: Record<string, Allocation>;
  assumedAnnualReturnByGoal: Record<string, number>;
}

export type AlertEventType =
  | "MARKET_DIP"
  | "MARKET_RALLY"
  | "PRICE_CHANGE"
  | "RATE_CHANGE"
  | "INCOME_RAISE"
  | "INCOME_PAUSE"
  | "TAX_CHANGE"
  | "GLIDE_SHIFT_50"
  | "GLIDE_SHIFT_100";

export interface ReviewAlertOption {
  id: string;
  kind:
    | "top_up_monthly"
    | "push_date"
    | "one_time_top_up"
    | "cheaper_item"
    | "optional_boost"
    | "move_to_savings_and_stop"
    | "glide_shift";
  title: string;
  tradeoff: string;
  suggested?: boolean;
  monthlyContribution?: number;
  horizonMonths?: number;
  oneTimeTopUp?: number;
  newTargetToday?: number;
  newTargetAmount?: number;
  newAllocation?: Allocation;
  projectedBalance?: number;
  reachedMonth?: number | null;
}

export interface ReviewPlanSnapshot {
  monthlyContribution: number;
  horizonMonths: number;
  targetMonth: string;
  allocation: Allocation;
  projectedBalance: number;
  targetAmount: number;
}

export interface ReviewAlert {
  id: string;
  goalId: string;
  eventType: AlertEventType;
  eventMonth: number;
  createdAt: string;
  status: "pending" | "approved" | "dismissed" | "reminded";
  headline: string;
  meansForGoal: string;
  gap: number;
  doNothing: boolean;
  beforePlan: ReviewPlanSnapshot;
  afterPlan: ReviewPlanSnapshot;
  options: ReviewAlertOption[];
  whatIfDoNothing: string;
  ruleFired: string;
  inputsSummary: string;
  explainHeadline?: string;
  explainWhy?: string;
  explainTradeoff?: string;
  newAssumedDebtRate?: number;
  newAssumedSavingsRate?: number;
  pauseMonths?: number;
  proposedProfilePatch?: Partial<UserProfile>;
  proposedGoalPatch?: Partial<Goal>;
  approvedOptionId?: string;
  snoozedUntil?: string;
}

export type ActivityType =
  | "demo_loaded"
  | "plan_approved"
  | "goal_created"
  | "goal_updated"
  | "goal_deleted"
  | "contribution_simulated"
  | "month_advanced"
  | "profile_updated"
  | "language_changed"
  | "alert_created"
  | "alert_resolved"
  | "reset";

export interface ActivityItem {
  id: string;
  timestamp: string;
  simulatedMonth: string; // YYYY-MM
  type: ActivityType;
  title: string;
  detail: string;
  goalId?: string;
  amount?: number;
}

export interface PakkaState {
  version: number;
  profile: UserProfile | null;
  goals: Goal[];
  planVersions: PlanVersion[];
  activityLog: ActivityItem[];
  alerts?: ReviewAlert[];
  demoMonthNumber?: number;
  language: AppLanguage;
  currentMonth: string; // YYYY-MM (simulated clock)
}
