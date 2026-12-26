"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ShieldCheck,
} from "lucide-react";
import {
  BottomNav,
  Card,
  DisclaimerFooter,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  TextButton,
  TopBar,
  useToast,
} from "@/components";
import { formatINR, formatMonthLabel } from "@/lib/format";
import { usePakkaStore, type Allocation } from "@/lib/store";
import { addMonthsToIsoMonth } from "@/lib/store/demo";

function formatSplit(allocation: Allocation): string {
  const parts: string[] = [];
  if (allocation["Debt fund"] > 0) parts.push(`${allocation["Debt fund"]}% Debt`);
  if (allocation.Savings > 0) parts.push(`${allocation.Savings}% Savings`);
  if (allocation["Equity fund"] > 0) parts.push(`${allocation["Equity fund"]}% Equity`);
  if (allocation.Gold > 0) parts.push(`${allocation.Gold}% Gold`);
  return parts.join(", ") || "100% Savings";
}

export default function ReviewAlertPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    state,
    updateAlert,
    updateGoal,
    updateProfile,
    addPlanVersion,
    logActivity,
  } = usePakkaStore();
  const { showToast } = useToast();

  const alert = useMemo(
    () => (state.alerts ?? []).find((a) => a.id === params?.id) ?? null,
    [state.alerts, params?.id]
  );
  const goal = useMemo(
    () => state.goals.find((g) => g.id === alert?.goalId) ?? state.goals[0] ?? null,
    [state.goals, alert?.goalId]
  );

  const [selectedOptionId, setSelectedOptionId] = useState<string>("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);

  useEffect(() => {
    if (!alert) return;
    const suggested = alert.options.find((o) => o.suggested) ?? alert.options[0];
    setSelectedOptionId(suggested?.id ?? "");
    setConsentChecked(false);
  }, [alert]);

  if (!alert) {
    return (
      <div className="flex min-h-full flex-1 flex-col bg-background">
        <TopBar title="Review alert" backHref="/home" />
        <main className="flex-1 px-4 py-6">
          <EmptyState
            icon={<HelpCircle className="h-6 w-6" aria-hidden="true" />}
            title="Alert not found"
            description="This alert may have been cleared when the demo was reset."
            actionLabel="Back to Home"
            onAction={() => router.push("/home")}
          />
        </main>
        <DisclaimerFooter />
        <BottomNav activeTab="home" />
      </div>
    );
  }

  const isCalmNoChange = alert.doNothing && alert.options.length === 0;
  const selectedOption =
    alert.options.find((o) => o.id === selectedOptionId) ?? alert.options[0];

  const previewAfterMonthly =
    selectedOption?.monthlyContribution ?? alert.afterPlan.monthlyContribution;
  const previewAfterHorizon =
    selectedOption?.horizonMonths ?? alert.afterPlan.horizonMonths;
  const previewAfterDate = addMonthsToIsoMonth(
    state.currentMonth,
    previewAfterHorizon
  );
  const previewAfterSplit =
    selectedOption?.newAllocation ?? alert.afterPlan.allocation;
  const previewAfterTarget =
    selectedOption?.newTargetAmount ?? alert.afterPlan.targetAmount;
  const previewAfterProjected =
    selectedOption?.projectedBalance ?? alert.afterPlan.projectedBalance;

  const handleGotIt = () => {
    updateAlert(alert.id, { status: "dismissed" });
    logActivity({
      type: "alert_resolved",
      title: "Reviewed — no change needed",
      detail: alert.headline,
      goalId: alert.goalId,
    });
    showToast("No change made to your plan.", "success");
    router.push("/home");
  };

  const handleApproveChange = () => {
    if (!consentChecked || !goal) return;

    const patch: Parameters<typeof updateGoal>[1] = {
      status: "on_track",
      approved: true,
    };

    if (selectedOption?.monthlyContribution !== undefined) {
      patch.monthlyContribution = selectedOption.monthlyContribution;
    }
    if (selectedOption?.horizonMonths !== undefined) {
      patch.horizonMonths = selectedOption.horizonMonths;
      patch.targetMonth = addMonthsToIsoMonth(
        state.currentMonth,
        selectedOption.horizonMonths
      );
    }
    if (selectedOption?.oneTimeTopUp) {
      patch.currentSaved = goal.currentSaved + selectedOption.oneTimeTopUp;
    }
    if (selectedOption?.newTargetToday) {
      patch.targetToday = selectedOption.newTargetToday;
    }
    if (selectedOption?.newTargetAmount) {
      patch.targetAmount = Math.round(selectedOption.newTargetAmount);
    } else if (alert.afterPlan.targetAmount !== alert.beforePlan.targetAmount) {
      patch.targetAmount = Math.round(alert.afterPlan.targetAmount);
    }
    if (selectedOption?.newAllocation) {
      patch.allocation = selectedOption.newAllocation;
    }
    if (alert.newAssumedDebtRate !== undefined) {
      patch.assumedDebtRatePct = alert.newAssumedDebtRate;
      patch.assumedAnnualReturnPct = alert.newAssumedDebtRate;
    }
    if (alert.newAssumedSavingsRate !== undefined) {
      patch.assumedSavingsRatePct = alert.newAssumedSavingsRate;
    }
    if (alert.pauseMonths) {
      patch.pausedMonths = (goal.pausedMonths ?? 0) + alert.pauseMonths;
    }
    if (alert.proposedGoalPatch) {
      Object.assign(patch, alert.proposedGoalPatch);
    }
    if (alert.proposedProfilePatch) {
      updateProfile(alert.proposedProfilePatch);
    }

    updateGoal(goal.id, patch);
    updateAlert(alert.id, {
      status: "approved",
      approvedOptionId: selectedOption?.id,
    });

    const nextVer =
      state.planVersions.reduce((max, p) => Math.max(max, p.version), 0) + 1;
    addPlanVersion({
      simulatedMonth: state.currentMonth,
      summary: `Plan v${nextVer} approved after ${alert.eventType}: ${selectedOption?.title ?? "Updated plan"} (simulated).`,
      reason: alert.headline,
      approvedByUser: true,
      totalMonthlyContribution:
        patch.monthlyContribution ?? goal.monthlyContribution,
      allocationsByGoal: {
        [goal.id]: patch.allocation ?? goal.allocation,
      },
      assumedAnnualReturnByGoal: {
        [goal.id]: patch.assumedDebtRatePct ?? goal.assumedAnnualReturnPct,
      },
    });

    showToast(`Plan v${nextVer} approved. Home and chart updated.`, "success");
    router.push("/home");
  };

  const handleKeepCurrent = () => {
    updateAlert(alert.id, { status: "dismissed" });
    logActivity({
      type: "alert_resolved",
      title: "Kept current plan",
      detail: `Declined change for: ${alert.headline}`,
      goalId: alert.goalId,
    });
    showToast("Current plan kept unchanged.", "info");
    router.push("/home");
  };

  const handleRemindLater = () => {
    const snooze = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    updateAlert(alert.id, { status: "reminded", snoozedUntil: snooze });
    logActivity({
      type: "alert_resolved",
      title: "Reminder set for 7 days",
      detail: alert.headline,
      goalId: alert.goalId,
    });
    showToast("We'll remind you in 7 days (simulated).", "info");
    router.push("/home");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Review change"
        subtitle={`Month ${alert.eventMonth} • ${goal?.name ?? "Goal"}`}
        backHref="/home"
      />

      <main className="flex-1 space-y-4 px-4 pt-4 pb-16">
        {/* What happened & What it means */}
        <Card
          className={[
            "space-y-2.5",
            isCalmNoChange
              ? "border-primary/30 bg-primary-light/60"
              : "border-warning/35 bg-warning-light/60",
          ].join(" ")}
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
            What happened
          </p>
          <h2 className="text-[17px] font-bold leading-snug text-ink">
            {alert.headline}
          </h2>
          <div className="border-t border-ink/10 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              What it means for your goal
            </p>
            <p className="mt-0.5 text-[13px] font-medium leading-relaxed text-ink">
              {alert.meansForGoal}
            </p>
          </div>
        </Card>

        {/* Numbers / wording label */}
        <div className="flex items-center gap-2 rounded-[12px] border border-line bg-white px-3 py-2 text-[11px] font-semibold text-ink-secondary">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>Numbers calculated by rules. Wording by AI.</span>
        </div>

        {/* Before vs After table */}
        <Card padding="none" className="overflow-hidden">
          <div className="border-b border-[#F1F3F7] px-4 py-2.5">
            <h3 className="text-[13px] font-bold text-ink">Before vs After</h3>
          </div>
          <table className="w-full table-fixed text-[12px]">
            <thead className="bg-background text-ink-muted">
              <tr>
                <th className="w-[34%] px-3 py-2 text-left font-semibold">Metric</th>
                <th className="w-[33%] px-2 py-2 text-right font-semibold">Before</th>
                <th className="w-[33%] px-3 py-2 text-right font-semibold text-ink">
                  After
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F7] break-words">
              <tr>
                <td className="px-3.5 py-2.5 text-ink-secondary">Monthly amount</td>
                <td className="px-2 py-2.5 text-right tabular-nums text-ink-muted">
                  {formatINR(alert.beforePlan.monthlyContribution)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                  {formatINR(previewAfterMonthly)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 text-ink-secondary">Date</td>
                <td className="px-2 py-2.5 text-right text-ink-muted">
                  {formatMonthLabel(alert.beforePlan.targetMonth)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold text-ink">
                  {formatMonthLabel(previewAfterDate)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 text-ink-secondary">Split</td>
                <td className="px-2 py-2.5 text-right text-ink-muted">
                  {formatSplit(alert.beforePlan.allocation)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold text-ink">
                  {formatSplit(previewAfterSplit)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 text-ink-secondary">
                  Projected (assumed)
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums text-ink-muted">
                  {formatINR(alert.beforePlan.projectedBalance)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                  {formatINR(previewAfterProjected)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 text-ink-secondary">Target</td>
                <td className="px-2 py-2.5 text-right tabular-nums text-ink-muted">
                  {formatINR(alert.beforePlan.targetAmount)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                  {formatINR(previewAfterTarget)}
                </td>
              </tr>
            </tbody>
          </table>
        </Card>

        {/* Calm no-change state vs Options + Consent + Actions */}
        {isCalmNoChange ? (
          <>
            <Card className="flex flex-col items-center gap-2 border-primary/25 bg-white py-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-[17px] font-bold text-ink">No change needed</h3>
              <p className="max-w-[280px] text-[13px] leading-relaxed text-ink-secondary">
                {alert.whatIfDoNothing}
              </p>
            </Card>
            <PrimaryButton onClick={handleGotIt}>Got it</PrimaryButton>
          </>
        ) : (
          <>
            {/* Option cards (radio) */}
            <section className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-ink">
                Choose an option
              </h3>
              <div role="radiogroup" aria-label="Plan update options" className="space-y-2.5">
                {alert.options.map((opt) => {
                  const active = selectedOption?.id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedOptionId(opt.id)}
                      className={[
                        "flex w-full items-start gap-3 rounded-card border p-3.5 text-left transition-all",
                        active
                          ? "border-primary bg-primary-light/60 shadow-card"
                          : "border-[#EFF1F6] bg-white shadow-card hover:border-primary/40",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-[#C7CDDC] bg-white",
                        ].join(" ")}
                        aria-hidden="true"
                      >
                        {active ? (
                          <span className="h-2 w-2 rounded-full bg-white" />
                        ) : null}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[14px] font-bold text-ink">
                            {opt.title}
                          </p>
                          {opt.suggested ? (
                            <span className="rounded-pill bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                              Suggested
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[12px] leading-snug text-ink-secondary">
                          <strong>Trade-off:</strong> {opt.tradeoff}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* What if I do nothing? */}
            <Card className="space-y-1">
              <p className="text-[13px] font-bold text-ink">
                What if I do nothing?
              </p>
              <p className="text-[12px] leading-relaxed text-ink-secondary">
                {alert.whatIfDoNothing}
              </p>
            </Card>

            {/* Why am I seeing this? */}
            <Card padding="none">
              <button
                type="button"
                onClick={() => setWhyOpen((prev) => !prev)}
                aria-expanded={whyOpen}
                className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left text-[13px] font-bold text-ink"
              >
                <span>Why am I seeing this?</span>
                {whyOpen ? (
                  <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                )}
              </button>
              {whyOpen ? (
                <div className="border-t border-[#F1F3F7] px-4 py-3 space-y-2 text-[12px] text-ink-secondary">
                  <p>
                    <strong className="text-ink">Rule fired:</strong>{" "}
                    {alert.ruleFired}
                  </p>
                  <p>
                    <strong className="text-ink">Inputs used:</strong>{" "}
                    {alert.inputsSummary}
                  </p>
                </div>
              ) : null}
            </Card>

            {/* Consent checkbox */}
            <Card>
              <label className="flex items-start gap-2.5 cursor-pointer text-[13px] leading-snug text-ink-secondary">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#00A67E]"
                />
                <span>
                  I understand this is a simulation using assumed returns, and I
                  approve updating my plan.
                </span>
              </label>
            </Card>

            {/* Action buttons */}
            <div className="space-y-2">
              <PrimaryButton
                disabled={!consentChecked}
                onClick={handleApproveChange}
              >
                Approve change
              </PrimaryButton>
              <SecondaryButton onClick={handleKeepCurrent}>
                Keep current plan
              </SecondaryButton>
              <div className="grid grid-cols-2 gap-1">
                <TextButton
                  leftIcon={<BellRing className="h-4 w-4" aria-hidden="true" />}
                  onClick={handleRemindLater}
                >
                  Remind me in 7 days
                </TextButton>
                <TextButton
                  leftIcon={<HelpCircle className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => router.push("/ask")}
                >
                  Ask a question
                </TextButton>
              </div>
            </div>
          </>
        )}
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />
    </div>
  );
}
