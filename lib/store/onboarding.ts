"use client";

import type { GoalCategory } from "./types";
import type { IncomeStability, RiskComfort } from "@/lib/engine";

export type IncomeTypeChoice = "fixed" | "incentive" | "irregular";

export interface OnboardingDraft {
  sentence: string;
  goalName: string;
  category: GoalCategory;
  targetToday: number;
  horizonMonths: number;
  priceInflationPct: number;
  parseConfidence: number | null;
  missingFields: string[];
  monthlyTakeHome: number;
  currentSavings: number;
  monthlyCapacity: number;
  incomeType: IncomeTypeChoice | "";
  hasEmergencyFund: boolean | null;
  riskComfort: RiskComfort | "";
}

export const ONBOARDING_DRAFT_KEY = "pakka_onboarding_draft_v1";

export const DEFAULT_ONBOARDING_DRAFT: OnboardingDraft = {
  sentence: "",
  goalName: "",
  category: "other",
  targetToday: 0,
  horizonMonths: 24,
  priceInflationPct: 5,
  parseConfidence: null,
  missingFields: [],
  monthlyTakeHome: 0,
  currentSavings: 0,
  monthlyCapacity: 0,
  incomeType: "",
  hasEmergencyFund: null,
  riskComfort: "",
};

export function incomeTypeToStability(
  incomeType: IncomeTypeChoice | ""
): IncomeStability {
  return incomeType === "fixed" ? "stable" : "variable";
}

export function loadOnboardingDraft(): OnboardingDraft {
  if (typeof window === "undefined") return DEFAULT_ONBOARDING_DRAFT;
  try {
    const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return DEFAULT_ONBOARDING_DRAFT;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    return { ...DEFAULT_ONBOARDING_DRAFT, ...parsed };
  } catch {
    return DEFAULT_ONBOARDING_DRAFT;
  }
}

export function saveOnboardingDraft(draft: OnboardingDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function patchOnboardingDraft(
  patch: Partial<OnboardingDraft>
): OnboardingDraft {
  const next = { ...loadOnboardingDraft(), ...patch };
  saveOnboardingDraft(next);
  return next;
}

export function clearOnboardingDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function saveAaravDraftToStorage(): OnboardingDraft {
  const aarav: OnboardingDraft = {
    sentence: "Bike 2 saal mein, 1.2 lakh",
    goalName: "Bike",
    category: "vehicle",
    targetToday: 120000,
    horizonMonths: 24,
    priceInflationPct: 5,
    parseConfidence: 1,
    missingFields: [],
    monthlyTakeHome: 45000,
    currentSavings: 40000,
    monthlyCapacity: 5000,
    incomeType: "fixed",
    hasEmergencyFund: true,
    riskComfort: "medium",
  };
  saveOnboardingDraft(aarav);
  return aarav;
}
