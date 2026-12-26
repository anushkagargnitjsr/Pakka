"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createDemoState, createEmptyState } from "./demo";
import { clearOnboardingDraft, saveAaravDraftToStorage } from "./onboarding";
import {
  clearStateFromStorage,
  loadStateFromStorage,
  saveStateToStorage,
} from "./storage";
import type {
  ActivityItem,
  AppLanguage,
  Goal,
  PakkaState,
  PlanVersion,
  ReviewAlert,
  UserProfile,
} from "./types";

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export interface PakkaStoreValue {
  state: PakkaState;
  hydrated: boolean;
  loadDemoUser: () => void;
  resetAll: () => void;
  setLanguage: (language: AppLanguage) => void;
  setCurrentMonth: (month: string) => void;
  setDemoMonthNumber: (monthNumber: number) => void;
  addAlert: (alert: Omit<ReviewAlert, "id" | "createdAt">) => ReviewAlert;
  updateAlert: (id: string, patch: Partial<ReviewAlert>) => void;
  clearAlerts: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  setProfile: (profile: UserProfile | null) => void;
  addGoal: (goal: Omit<Goal, "id" | "createdAt" | "updatedAt">) => Goal;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  addPlanVersion: (
    plan: Omit<PlanVersion, "id" | "version" | "createdAt">
  ) => PlanVersion;
  logActivity: (
    item: Omit<ActivityItem, "id" | "timestamp" | "simulatedMonth"> & {
      simulatedMonth?: string;
    }
  ) => void;
}

const PakkaStoreContext = createContext<PakkaStoreValue | null>(null);

export function PakkaProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PakkaState>(() => createEmptyState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadStateFromStorage();
    setState(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveStateToStorage(state);
  }, [state, hydrated]);

  const loadDemoUser = useCallback(() => {
    const demo = createDemoState();
    saveAaravDraftToStorage();
    const demoActivity: ActivityItem = {
      id: makeId("act"),
      timestamp: new Date().toISOString(),
      simulatedMonth: demo.currentMonth,
      type: "demo_loaded",
      title: "Demo user loaded (Aarav)",
      detail: "Loaded Aarav's Bike goal (simulation only).",
    };
    setState({
      ...demo,
      activityLog: [demoActivity, ...demo.activityLog],
    });
  }, []);

  const resetAll = useCallback(() => {
    clearStateFromStorage();
    clearOnboardingDraft();
    setState(createEmptyState());
  }, []);

  const setLanguage = useCallback((language: AppLanguage) => {
    setState((prev) => {
      if (prev.language === language) return prev;
      return {
        ...prev,
        language,
        activityLog: [
          {
            id: makeId("act"),
            timestamp: new Date().toISOString(),
            simulatedMonth: prev.currentMonth,
            type: "language_changed",
            title: "Language updated",
            detail:
              language === "en"
                ? "Switched copy preference to English."
                : "Switched copy preference to Hinglish.",
          },
          ...prev.activityLog,
        ],
      };
    });
  }, []);

  const setCurrentMonth = useCallback((month: string) => {
    setState((prev) => ({
      ...prev,
      currentMonth: month,
      activityLog: [
        {
          id: makeId("act"),
          timestamp: new Date().toISOString(),
          simulatedMonth: month,
          type: "month_advanced",
          title: `Simulated month set to ${month}`,
          detail: "Simulation clock updated. No real money moved.",
        },
        ...prev.activityLog,
      ],
    }));
  }, []);

  const setDemoMonthNumber = useCallback((monthNumber: number) => {
    const clamped = Math.min(24, Math.max(0, Math.round(monthNumber)));
    setState((prev) => ({
      ...prev,
      demoMonthNumber: clamped,
    }));
  }, []);

  const addAlert = useCallback(
    (input: Omit<ReviewAlert, "id" | "createdAt">): ReviewAlert => {
      const created: ReviewAlert = {
        ...input,
        id: makeId("alert"),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        alerts: [created, ...(prev.alerts ?? [])],
        activityLog: [
          {
            id: makeId("act"),
            timestamp: created.createdAt,
            simulatedMonth: prev.currentMonth,
            type: "alert_created",
            title: `Review needed: ${created.headline}`,
            detail: created.meansForGoal,
            goalId: created.goalId,
          },
          ...prev.activityLog,
        ],
      }));
      return created;
    },
    []
  );

  const updateAlert = useCallback((id: string, patch: Partial<ReviewAlert>) => {
    setState((prev) => ({
      ...prev,
      alerts: (prev.alerts ?? []).map((a) =>
        a.id === id ? { ...a, ...patch } : a
      ),
    }));
  }, []);

  const clearAlerts = useCallback(() => {
    setState((prev) => ({
      ...prev,
      alerts: [],
    }));
  }, []);

  const setProfile = useCallback((profile: UserProfile | null) => {
    setState((prev) => ({
      ...prev,
      profile,
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => {
      const base: UserProfile = prev.profile ?? {
        name: "You",
        age: 24,
        yearsEarning: 1,
        monthlyIncome: 50000,
        monthlyFixedExpenses: 30000,
        emergencyBuffer: 30000,
        riskComfort: "balanced",
        payDay: 1,
        onboardingDone: false,
      };
      return {
        ...prev,
        profile: { ...base, ...patch },
        activityLog: [
          {
            id: makeId("act"),
            timestamp: new Date().toISOString(),
            simulatedMonth: prev.currentMonth,
            type: "profile_updated",
            title: "Profile updated",
            detail: "Saved updated income or comfort details locally.",
          },
          ...prev.activityLog,
        ],
      };
    });
  }, []);

  const addGoal = useCallback(
    (input: Omit<Goal, "id" | "createdAt" | "updatedAt">): Goal => {
      const now = new Date().toISOString();
      const created: Goal = {
        ...input,
        id: makeId("goal"),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        goals: [...prev.goals, created],
        activityLog: [
          {
            id: makeId("act"),
            timestamp: now,
            simulatedMonth: prev.currentMonth,
            type: "goal_created",
            title: `Goal added: ${created.name}`,
            detail: `Target ₹${created.targetAmount.toLocaleString("en-IN")} in ${created.horizonMonths} months.`,
            goalId: created.id,
            amount: created.targetAmount,
          },
          ...prev.activityLog,
        ],
      }));
      return created;
    },
    []
  );

  const updateGoal = useCallback((id: string, patch: Partial<Goal>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.goals.find((g) => g.id === id);
      if (!target) return prev;
      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id ? { ...g, ...patch, updatedAt: now } : g
        ),
        activityLog: [
          {
            id: makeId("act"),
            timestamp: now,
            simulatedMonth: prev.currentMonth,
            type: "goal_updated",
            title: `Goal updated: ${patch.name ?? target.name}`,
            detail: "Saved updated goal settings locally.",
            goalId: id,
          },
          ...prev.activityLog,
        ],
      };
    });
  }, []);

  const deleteGoal = useCallback((id: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.goals.find((g) => g.id === id);
      if (!target) return prev;
      return {
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
        activityLog: [
          {
            id: makeId("act"),
            timestamp: now,
            simulatedMonth: prev.currentMonth,
            type: "goal_deleted",
            title: `Goal removed: ${target.name}`,
            detail: "Removed goal from your local prototype store.",
            goalId: id,
          },
          ...prev.activityLog,
        ],
      };
    });
  }, []);

  const addPlanVersion = useCallback(
    (plan: Omit<PlanVersion, "id" | "version" | "createdAt">): PlanVersion => {
      const now = new Date().toISOString();
      let createdPlan!: PlanVersion;
      setState((prev) => {
        const nextVersion =
          prev.planVersions.reduce((max, p) => Math.max(max, p.version), 0) + 1;
        createdPlan = {
          ...plan,
          id: makeId("plan"),
          version: nextVersion,
          createdAt: now,
        };
        return {
          ...prev,
          planVersions: [createdPlan, ...prev.planVersions],
          activityLog: [
            {
              id: makeId("act"),
              timestamp: now,
              simulatedMonth: plan.simulatedMonth,
              type: "plan_approved",
              title: `Plan v${nextVersion} ${plan.approvedByUser ? "approved" : "drafted"}`,
              detail: plan.summary,
              amount: plan.totalMonthlyContribution,
            },
            ...prev.activityLog,
          ],
        };
      });
      return createdPlan;
    },
    []
  );

  const logActivity = useCallback(
    (
      item: Omit<ActivityItem, "id" | "timestamp" | "simulatedMonth"> & {
        simulatedMonth?: string;
      }
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        activityLog: [
          {
            ...item,
            id: makeId("act"),
            timestamp: now,
            simulatedMonth: item.simulatedMonth ?? prev.currentMonth,
          },
          ...prev.activityLog,
        ],
      }));
    },
    []
  );

  const value = useMemo<PakkaStoreValue>(
    () => ({
      state,
      hydrated,
      loadDemoUser,
      resetAll,
      setLanguage,
      setCurrentMonth,
      setDemoMonthNumber,
      addAlert,
      updateAlert,
      clearAlerts,
      updateProfile,
      setProfile,
      addGoal,
      updateGoal,
      deleteGoal,
      addPlanVersion,
      logActivity,
    }),
    [
      state,
      hydrated,
      loadDemoUser,
      resetAll,
      setLanguage,
      setCurrentMonth,
      setDemoMonthNumber,
      addAlert,
      updateAlert,
      clearAlerts,
      updateProfile,
      setProfile,
      addGoal,
      updateGoal,
      deleteGoal,
      addPlanVersion,
      logActivity,
    ]
  );

  return (
    <PakkaStoreContext.Provider value={value}>
      {children}
    </PakkaStoreContext.Provider>
  );
}

export function usePakkaStore(): PakkaStoreValue {
  const ctx = useContext(PakkaStoreContext);
  if (!ctx) {
    throw new Error("usePakkaStore must be used inside <PakkaProvider>");
  }
  return ctx;
}

export * from "./types";
export { createDemoState, createEmptyState, STORE_VERSION } from "./demo";
export {
  STORAGE_KEY,
  loadStateFromStorage,
  saveStateToStorage,
  clearStateFromStorage,
} from "./storage";
