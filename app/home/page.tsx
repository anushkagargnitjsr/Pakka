"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  PauseCircle,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  BottomNav,
  BottomSheet,
  Card,
  ChipGroup,
  DisclaimerFooter,
  EmptyState,
  PrimaryButton,
  ProgressBar,
  RupeeInput,
  SecondaryButton,
  SkeletonCard,
  StatusPill,
  TopBar,
  useToast,
} from "@/components";
import {
  DEFAULT_ASSUMED_RATES,
  evaluateEvent,
  projectPath,
  type EngineInput,
} from "@/lib/engine";
import { formatINR, formatMonthLabel } from "@/lib/format";
import { usePakkaStore, type Goal } from "@/lib/store";
import { patchOnboardingDraft } from "@/lib/store/onboarding";

const MAX_GOALS = 3;

function goalToEngineInput(goal: Goal): EngineInput {
  const inflation = goal.priceInflationPct ?? 5;
  const targetToday =
    goal.targetToday ??
    Math.round(
      goal.targetAmount / Math.pow(1 + inflation / 100, goal.horizonMonths / 12)
    );
  return {
    targetToday,
    horizonMonths: goal.horizonMonths,
    priceInflationPct: inflation,
    currentSavings: goal.currentSaved,
    monthlyContribution: goal.monthlyContribution,
    monthlyCapacity: Math.max(goal.monthlyCapacity ?? goal.monthlyContribution, goal.monthlyContribution),
    incomeStability: goal.incomeStability ?? "stable",
    riskComfort: goal.riskComfortEngine ?? "medium",
    hasEmergencyFund: goal.hasEmergencyFund ?? true,
    assumedRates: { ...DEFAULT_ASSUMED_RATES },
    currentMonth: 0,
  };
}

export default function HomePage() {
  const router = useRouter();
  const {
    state,
    hydrated,
    loadDemoUser,
    updateGoal,
    deleteGoal,
    addPlanVersion,
    logActivity,
  } = usePakkaStore();
  const { showToast } = useToast();

  // Bottom sheets for interactive goal actions
  const [addMoneyGoal, setAddMoneyGoal] = useState<Goal | null>(null);
  const [addMoneyAmount, setAddMoneyAmount] = useState(5000);

  const [pauseGoal, setPauseGoal] = useState<Goal | null>(null);
  const [pauseMonths, setPauseMonths] = useState<"1" | "2" | "3">("1");

  const [deleteTargetGoal, setDeleteTargetGoal] = useState<Goal | null>(null);

  const pendingAlerts = useMemo(
    () =>
      (state.alerts ?? []).filter(
        (a) => a.status === "pending" || a.status === "reminded"
      ),
    [state.alerts]
  );

  const pendingItems = useMemo(
    () =>
      state.goals.filter(
        (g) => g.approved === false || g.status !== "on_track"
      ),
    [state.goals]
  );

  const pausePreview = useMemo(() => {
    if (!pauseGoal) return null;
    const input = goalToEngineInput(pauseGoal);
    return evaluateEvent(input, {
      type: "INCOME_PAUSE",
      months: Number(pauseMonths),
      startMonth: 1,
    });
  }, [pauseGoal, pauseMonths]);

  const handleConfirmAddMoney = () => {
    if (!addMoneyGoal || addMoneyAmount <= 0) return;
    const nextSaved = addMoneyGoal.currentSaved + addMoneyAmount;
    const proj = projectPath({
      ...goalToEngineInput(addMoneyGoal),
      currentSavings: nextSaved,
    });

    updateGoal(addMoneyGoal.id, {
      currentSaved: nextSaved,
      status: proj.status,
    });
    logActivity({
      type: "contribution_simulated",
      title: `Added ${formatINR(addMoneyAmount)} to ${addMoneyGoal.name}`,
      detail: `Simulated top-up updated balance to ${formatINR(nextSaved)} (no real money moved).`,
      goalId: addMoneyGoal.id,
      amount: addMoneyAmount,
    });
    showToast(`Added ${formatINR(addMoneyAmount)} (simulated).`, "success");
    setAddMoneyGoal(null);
  };

  const handleConfirmPause = () => {
    if (!pauseGoal || !pausePreview) return;
    const months = Number(pauseMonths);
    const nextMonthly =
      pausePreview.options[0]?.kind === "top_up_monthly" &&
      pausePreview.options[0].monthlyContribution
        ? pausePreview.options[0].monthlyContribution
        : pauseGoal.monthlyContribution;

    updateGoal(pauseGoal.id, {
      pausedMonths: (pauseGoal.pausedMonths ?? 0) + months,
      status: pausePreview.newPlan.status,
    });
    addPlanVersion({
      simulatedMonth: state.currentMonth,
      summary: `Paused ${pauseGoal.name} for ${months} month${months > 1 ? "s" : ""}. Suggested catch-up: ${formatINR(nextMonthly)}/mo (no forced redemption).`,
      reason: "User confirmed simulated contribution pause",
      approvedByUser: true,
      totalMonthlyContribution: state.goals.reduce(
        (sum, g) => sum + g.monthlyContribution,
        0
      ),
      allocationsByGoal: { [pauseGoal.id]: pauseGoal.allocation },
      assumedAnnualReturnByGoal: {
        [pauseGoal.id]: pauseGoal.assumedAnnualReturnPct,
      },
    });
    showToast(
      `Paused ${pauseGoal.name} for ${months} month${months > 1 ? "s" : ""} (simulated).`,
      "info"
    );
    setPauseGoal(null);
  };

  const handleEditGoal = (goal: Goal) => {
    const inflation = goal.priceInflationPct ?? 5;
    const targetToday =
      goal.targetToday ??
      Math.round(
        goal.targetAmount /
          Math.pow(1 + inflation / 100, goal.horizonMonths / 12)
      );
    patchOnboardingDraft({
      sentence: goal.notes ?? "",
      goalName: goal.name,
      category: goal.category,
      targetToday,
      horizonMonths: goal.horizonMonths,
      priceInflationPct: inflation,
      currentSavings: goal.currentSaved,
      monthlyCapacity: goal.monthlyCapacity ?? goal.monthlyContribution,
      incomeType:
        goal.incomeStability === "variable" ? "incentive" : "fixed",
      hasEmergencyFund: goal.hasEmergencyFund ?? true,
      riskComfort: goal.riskComfortEngine ?? "medium",
    });
    router.push("/onboarding/confirm");
  };

  const handleConfirmDelete = () => {
    if (!deleteTargetGoal) return;
    deleteGoal(deleteTargetGoal.id);
    showToast(`Deleted "${deleteTargetGoal.name}".`, "info");
    setDeleteTargetGoal(null);
  };

  const handleNewGoal = () => {
    if (state.goals.length >= MAX_GOALS) {
      showToast("Maximum 3 active goals in this prototype.", "warning");
      return;
    }
    router.push("/onboarding/goal");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Home"
        subtitle={`Simulated month: ${formatMonthLabel(state.currentMonth)}`}
        showBack={false}
        rightSlot={
          <button
            type="button"
            onClick={handleNewGoal}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-pill bg-primary px-3 text-[12px] font-semibold text-white hover:bg-primary-dark disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New goal</span>
          </button>
        }
      />

      <main className="flex-1 space-y-4 px-4 pt-4 pb-16">
        {!hydrated ? (
          <div className="space-y-3">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={3} />
          </div>
        ) : state.goals.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
            title="No active goals yet"
            description="Name a goal 6–36 months away and Pakka will build a clear, step-by-step plan."
            actionLabel="Start my goal"
            onAction={() => router.push("/onboarding/goal")}
            secondaryAction={
              <button
                type="button"
                onClick={() => {
                  loadDemoUser();
                  showToast("Loaded Aarav's demo goal.", "success");
                  router.push("/plan");
                }}
                className="inline-flex min-h-[48px] items-center px-3 text-[14px] font-semibold text-primary hover:underline"
              >
                Try demo (Aarav)
              </button>
            }
          />
        ) : (
          <>
            {/* What needs you */}
            <section className="space-y-2">
              <h2 className="text-[14px] font-bold text-ink">What needs you</h2>
              {pendingAlerts.length === 0 && pendingItems.length === 0 ? (
                <Card className="flex items-center gap-2.5 border-primary/25 bg-primary-light/60">
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <p className="text-[13px] font-semibold text-ink">
                    Nothing to do. You&apos;re on track.
                  </p>
                </Card>
              ) : (
                <div className="space-y-2">
                  {pendingAlerts.map((alert) => {
                    const calm = alert.doNothing && alert.options.length === 0;
                    return (
                      <Card
                        key={alert.id}
                        className={[
                          "flex items-center justify-between gap-3",
                          calm
                            ? "border-primary/30 bg-primary-light/60"
                            : "border-warning/35 bg-warning-light/70",
                        ].join(" ")}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          {calm ? (
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold leading-snug text-ink">
                              {alert.headline}
                            </p>
                            <p className="mt-0.5 text-[11px] text-ink-secondary">
                              Month {alert.eventMonth}
                              {alert.status === "reminded"
                                ? " • Snoozed 7 days"
                                : alert.gap > 0
                                  ? ` • Gap ${formatINR(alert.gap)}`
                                  : " • Tap to review"}
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/review/${encodeURIComponent(alert.id)}`}
                          className="shrink-0 rounded-pill bg-ink px-3 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Review
                        </Link>
                      </Card>
                    );
                  })}

                  {pendingItems.map((goal) => (
                    <Card
                      key={`pending-${goal.id}`}
                      className="flex items-center justify-between gap-3 border-warning/35 bg-warning-light/70"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-ink">
                            {goal.approved === false
                              ? `Approve plan: ${goal.name}`
                              : `Review ${goal.name}`}
                          </p>
                          <p className="text-[11px] text-ink-secondary">
                            {goal.approved === false
                              ? "Waiting for your consent before saving."
                              : "Goal needs a small adjustment."}
                          </p>
                        </div>
                      </div>
                      <Link
                        href={`/plan?goalId=${encodeURIComponent(goal.id)}`}
                        className="shrink-0 rounded-pill bg-ink px-3 py-1.5 text-[11px] font-semibold text-white"
                      >
                        Review
                      </Link>
                    </Card>
                  ))}
                </div>
              )}
            </section>

            {/* Goal cards */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-bold text-ink">
                  Your goals ({state.goals.length}/{MAX_GOALS})
                </h2>
                <span className="text-[11px] text-ink-muted">
                  Simulation • assumed returns
                </span>
              </div>

              {state.goals.map((goal) => (
                <Card key={goal.id} className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[16px] font-bold text-ink">
                        {goal.name}
                      </h3>
                      <p className="mt-0.5 text-[12px] text-ink-muted tabular-nums">
                        {goal.horizonMonths} months left • Target{" "}
                        {formatMonthLabel(goal.targetMonth)}
                      </p>
                    </div>
                    <StatusPill status={goal.status} />
                  </div>

                  <ProgressBar
                    value={goal.currentSaved}
                    max={goal.targetAmount}
                    tone={
                      goal.status === "on_track"
                        ? "primary"
                        : goal.status === "needs_attention"
                          ? "warning"
                          : "danger"
                    }
                    label={`${formatINR(goal.currentSaved)} of ${formatINR(goal.targetAmount)}`}
                    showPercent
                  />

                  <div className="flex items-center justify-between rounded-[12px] bg-background px-3 py-2 text-[12px]">
                    <span className="text-ink-muted">Next contribution</span>
                    <span className="font-bold text-ink tabular-nums">
                      {formatINR(goal.monthlyContribution)}/mo
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <PrimaryButton
                      onClick={() =>
                        router.push(`/plan?goalId=${encodeURIComponent(goal.id)}`)
                      }
                    >
                      View plan
                    </PrimaryButton>
                    <SecondaryButton
                      onClick={() => {
                        setAddMoneyAmount(5000);
                        setAddMoneyGoal(goal);
                      }}
                    >
                      Add money
                    </SecondaryButton>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 border-t border-[#F1F3F7] pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPauseMonths("1");
                        setPauseGoal(goal);
                      }}
                      className="inline-flex min-h-[48px] items-center justify-center gap-1 rounded-[10px] text-[12px] font-semibold text-ink-secondary hover:bg-background hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditGoal(goal)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-1 rounded-[10px] text-[12px] font-semibold text-ink-secondary hover:bg-background hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit goal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetGoal(goal)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-1 rounded-[10px] text-[12px] font-semibold text-danger hover:bg-danger-light focus:outline-none focus-visible:ring-2 focus-visible:ring-danger/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </Card>
              ))}
            </section>

            <SecondaryButton
              disabled={state.goals.length >= MAX_GOALS}
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={handleNewGoal}
            >
              {state.goals.length >= MAX_GOALS
                ? "Maximum 3 goals reached"
                : "+ New goal"}
            </SecondaryButton>
          </>
        )}
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />

      {/* Add money sheet */}
      <BottomSheet
        open={Boolean(addMoneyGoal)}
        onClose={() => setAddMoneyGoal(null)}
        title={addMoneyGoal ? `Add money to ${addMoneyGoal.name}` : "Add money"}
        subtitle="Simulation only — no real payment happens"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <SecondaryButton onClick={() => setAddMoneyGoal(null)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton
              disabled={addMoneyAmount <= 0}
              onClick={handleConfirmAddMoney}
            >
              Confirm (simulated)
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-3">
          <RupeeInput
            label="Simulated top-up amount"
            value={addMoneyAmount}
            onChange={setAddMoneyAmount}
            placeholder="5,000"
          />
          {addMoneyGoal ? (
            <p className="text-[12px] text-ink-muted">
              New simulated balance:{" "}
              <strong className="text-ink tabular-nums">
                {formatINR(addMoneyGoal.currentSaved + addMoneyAmount)}
              </strong>
            </p>
          ) : null}
        </div>
      </BottomSheet>

      {/* Pause sheet */}
      <BottomSheet
        open={Boolean(pauseGoal)}
        onClose={() => setPauseGoal(null)}
        title={pauseGoal ? `Pause ${pauseGoal.name}` : "Pause goal"}
        subtitle="See the impact first — no forced redemption"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <SecondaryButton onClick={() => setPauseGoal(null)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton onClick={handleConfirmPause}>
              Confirm pause (simulated)
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-4">
          <ChipGroup
            label="How many months to pause?"
            options={[
              { value: "1", label: "1 month" },
              { value: "2", label: "2 months" },
              { value: "3", label: "3 months" },
            ]}
            value={pauseMonths}
            onChange={(val) => setPauseMonths(val as "1" | "2" | "3")}
          />

          {pausePreview ? (
            <div className="rounded-[12px] bg-background p-3 space-y-2 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Projected end (assumed)</span>
                <span className="font-bold text-ink tabular-nums">
                  {formatINR(pausePreview.newPlan.endingBalance)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Estimated shortfall</span>
                <span className="font-bold text-danger tabular-nums">
                  {formatINR(pausePreview.gap)}
                </span>
              </div>
              {pausePreview.options[0]?.monthlyContribution ? (
                <p className="border-t border-line pt-2 text-ink-secondary">
                  To catch up after pausing, monthly saving would be{" "}
                  <strong className="text-ink tabular-nums">
                    {formatINR(pausePreview.options[0].monthlyContribution)}/mo
                  </strong>
                  . Nothing is sold or redeemed.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </BottomSheet>

      {/* Delete confirmation sheet */}
      <BottomSheet
        open={Boolean(deleteTargetGoal)}
        onClose={() => setDeleteTargetGoal(null)}
        title="Delete goal?"
        subtitle="This removes the goal from your local prototype store"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <SecondaryButton onClick={() => setDeleteTargetGoal(null)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton
              className="!bg-danger hover:!bg-[#A52525]"
              onClick={handleConfirmDelete}
            >
              Delete goal
            </PrimaryButton>
          </div>
        }
      >
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          Are you sure you want to remove{" "}
          <strong className="text-ink">{deleteTargetGoal?.name}</strong>? Your
          past activity log entries will stay visible.
        </p>
      </BottomSheet>
    </div>
  );
}
