"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Download, Shield, Trash2 } from "lucide-react";
import {
  BottomNav,
  BottomSheet,
  Card,
  ChipGroup,
  DisclaimerFooter,
  PrimaryButton,
  RupeeInput,
  SecondaryButton,
  TopBar,
  useToast,
} from "@/components";
import { formatINR } from "@/lib/format";
import {
  usePakkaStore,
  type AppLanguage,
  type RiskComfort,
} from "@/lib/store";

const LANG_OPTIONS: { value: AppLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "hi-en", label: "Hinglish" },
];

const COMFORT_OPTIONS: { value: RiskComfort; label: string }[] = [
  { value: "cautious", label: "Low" },
  { value: "balanced", label: "Medium" },
  { value: "growth", label: "High" },
];

const NOTIF_STORAGE_KEY = "pakka_notifications_v1";

export default function ProfilePage() {
  const router = useRouter();
  const {
    state,
    setLanguage,
    addAlert,
    resetAll,
    logActivity,
  } = usePakkaStore();
  const { showToast } = useToast();

  const activeGoal = state.goals[0] ?? null;

  const [income, setIncome] = useState(45000);
  const [capacity, setCapacity] = useState(5000);
  const [emergencyBuffer, setEmergencyBuffer] = useState(60000);
  const [comfort, setComfort] = useState<RiskComfort>("balanced");
  const [notificationsOn, setNotificationsOn] = useState(true);

  const [dataSheetOpen, setDataSheetOpen] = useState(false);
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);

  useEffect(() => {
    setIncome(state.profile?.monthlyIncome ?? 45000);
    setCapacity(activeGoal?.monthlyCapacity ?? 5000);
    setEmergencyBuffer(state.profile?.emergencyBuffer ?? 60000);
    setComfort(state.profile?.riskComfort ?? "balanced");

    try {
      const saved = window.localStorage.getItem(NOTIF_STORAGE_KEY);
      if (saved === "false") setNotificationsOn(false);
    } catch {
      // ignore
    }
  }, [state.profile, activeGoal?.monthlyCapacity]);

  const handleProposeProfileChange = () => {
    if (!activeGoal) {
      showToast("Create or load a goal first to request a plan review.", "info");
      return;
    }

    const afterRisk =
      comfort === "cautious"
        ? "low"
        : comfort === "growth"
          ? "high"
          : "medium";

    addAlert({
      goalId: activeGoal.id,
      eventType: "INCOME_RAISE",
      eventMonth: state.demoMonthNumber ?? 1,
      status: "pending",
      headline: "Profile change requested — review before applying",
      meansForGoal: `Updated take-home ${formatINR(income)}, capacity ${formatINR(capacity)}/mo, emergency buffer ${formatINR(emergencyBuffer)}, comfort: ${afterRisk}. No plan changed yet.`,
      gap: 0,
      doNothing: false,
      beforePlan: {
        monthlyContribution: activeGoal.monthlyContribution,
        horizonMonths: activeGoal.horizonMonths,
        targetMonth: activeGoal.targetMonth,
        allocation: activeGoal.allocation,
        projectedBalance: activeGoal.targetAmount,
        targetAmount: activeGoal.targetAmount,
      },
      afterPlan: {
        monthlyContribution: Math.min(activeGoal.monthlyContribution, capacity) || activeGoal.monthlyContribution,
        horizonMonths: activeGoal.horizonMonths,
        targetMonth: activeGoal.targetMonth,
        allocation: activeGoal.allocation,
        projectedBalance: activeGoal.targetAmount,
        targetAmount: activeGoal.targetAmount,
      },
      options: [
        {
          id: "opt-apply-profile",
          kind: "top_up_monthly",
          title: `Approve new capacity (${formatINR(capacity)}/mo)`,
          tradeoff: "Updates your saved comfort and capacity settings without silent edits.",
          suggested: true,
          monthlyContribution: activeGoal.monthlyContribution,
        },
      ],
      whatIfDoNothing:
        "Your current goal plan remains untouched until you explicitly approve this review card.",
      ruleFired: "EXPLICIT_APPROVAL_REQUIRED_ON_PROFILE_EDIT",
      inputsSummary: `Take-home: ${formatINR(income)}, Capacity: ${formatINR(capacity)}, Buffer: ${formatINR(emergencyBuffer)}, Comfort: ${afterRisk}`,
      proposedProfilePatch: {
        monthlyIncome: income,
        emergencyBuffer,
        riskComfort: comfort,
      },
      proposedGoalPatch: {
        monthlyCapacity: capacity,
        hasEmergencyFund: emergencyBuffer > 0,
        riskComfortEngine: afterRisk,
      },
    });

    showToast("Approval card sent to Home. Nothing changed silently.", "success");
    router.push("/home");
  };

  const handleToggleNotifications = () => {
    const next = !notificationsOn;
    setNotificationsOn(next);
    try {
      window.localStorage.setItem(NOTIF_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
    showToast(
      next ? "Reminders turned on (simulated)." : "Reminders turned off.",
      "info"
    );
  };

  const handleExportData = () => {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pakka-data-export.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      logActivity({
        type: "profile_updated",
        title: "Exported local data (JSON)",
        detail: "Downloaded pakka-data-export.json from browser storage.",
      });
      showToast("Downloaded pakka-data-export.json", "success");
    } catch {
      showToast("Could not export file on this browser.", "error");
    }
  };

  const handleDeleteEverything = () => {
    resetAll();
    try {
      window.localStorage.removeItem(NOTIF_STORAGE_KEY);
      window.localStorage.removeItem("pakka_ask_chat_v1");
    } catch {
      // ignore
    }
    setDeleteSheetOpen(false);
    showToast("All local prototype data deleted.", "info");
    router.push("/");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Profile"
        subtitle="Edits require approval — never silent"
        backHref="/home"
      />

      <main className="flex-1 space-y-4 px-4 py-4">
        <Card className="space-y-4">
          <p className="text-[14px] font-bold text-ink">
            Money &amp; comfort settings
          </p>

          <RupeeInput
            label="Monthly take-home"
            value={income}
            onChange={setIncome}
          />
          <RupeeInput
            label="Monthly saving capacity"
            value={capacity}
            onChange={setCapacity}
          />
          <RupeeInput
            label="Emergency fund balance"
            value={emergencyBuffer}
            onChange={setEmergencyBuffer}
          />

          <ChipGroup
            label="Risk comfort"
            options={COMFORT_OPTIONS}
            value={comfort}
            onChange={setComfort}
          />

          <PrimaryButton onClick={handleProposeProfileChange}>
            Create approval card
          </PrimaryButton>
          <p className="text-[11px] text-ink-muted">
            Saving creates a review card on Home. Pakka never edits your active
            plan silently.
          </p>
        </Card>

        <Card>
          <ChipGroup
            label="Language"
            options={LANG_OPTIONS}
            value={state.language}
            onChange={(lang) => {
              setLanguage(lang);
              showToast(
                lang === "en"
                  ? "Language set to English."
                  : lang === "hi"
                    ? "Language set to Hindi."
                    : "Language set to Hinglish.",
                "info"
              );
            }}
          />
        </Card>

        <Card className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <p className="text-[14px] font-bold text-ink">Notifications</p>
              <p className="text-[11px] text-ink-muted">
                Simulated reminders for reviews
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notificationsOn}
            onClick={handleToggleNotifications}
            className={[
              "relative h-7 w-12 shrink-0 rounded-pill transition-colors",
              notificationsOn ? "bg-primary" : "bg-[#CBD2E1]",
            ].join(" ")}
          >
            <span
              className={[
                "absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform",
                notificationsOn ? "left-[22px]" : "left-0.5",
              ].join(" ")}
            />
          </button>
        </Card>

        <Card className="space-y-2.5">
          <SecondaryButton
            leftIcon={<Shield className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setDataSheetOpen(true)}
          >
            What data we use
          </SecondaryButton>
          <SecondaryButton
            leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
            onClick={handleExportData}
          >
            Export my data
          </SecondaryButton>
          <SecondaryButton
            leftIcon={<Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />}
            className="!border-danger/35 !text-danger hover:!bg-danger-light"
            onClick={() => setDeleteSheetOpen(true)}
          >
            Delete everything
          </SecondaryButton>
        </Card>
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="profile" />

      {/* What data we use sheet */}
      <BottomSheet
        open={dataSheetOpen}
        onClose={() => setDataSheetOpen(false)}
        title="What data we use"
        subtitle="Privacy-first concept prototype"
        footer={
          <PrimaryButton onClick={() => setDataSheetOpen(false)}>
            Got it
          </PrimaryButton>
        }
      >
        <ul className="space-y-2 text-[13px] leading-relaxed text-ink-secondary list-disc pl-5">
          <li>No login, phone number, PAN, or bank account is ever collected.</li>
          <li>
            Your goals, plans, and activity stay strictly in this browser&apos;s
            localStorage.
          </li>
          <li>
            If Gemini AI is enabled on the server, personal identifiers are
            stripped before sending text for parsing or explanation.
          </li>
          <li>No real payments happen; all returns are assumed simulations.</li>
        </ul>
      </BottomSheet>

      {/* Delete confirmation sheet */}
      <BottomSheet
        open={deleteSheetOpen}
        onClose={() => setDeleteSheetOpen(false)}
        title="Delete everything?"
        subtitle="This clears all local goals, plans, chat, and logs"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <SecondaryButton onClick={() => setDeleteSheetOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton
              className="!bg-danger hover:!bg-[#A52525]"
              onClick={handleDeleteEverything}
            >
              Delete everything
            </PrimaryButton>
          </div>
        }
      >
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          Are you sure you want to wipe all locally saved data in this
          prototype? This action cannot be undone.
        </p>
      </BottomSheet>
    </div>
  );
}
