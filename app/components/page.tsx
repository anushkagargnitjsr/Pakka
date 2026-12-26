"use client";

import React, { useState } from "react";
import { Sparkles, Target, Trash2 } from "lucide-react";
import {
  AllocationBar,
  BottomNav,
  BottomSheet,
  Card,
  ChipGroup,
  DisclaimerFooter,
  EmptyState,
  InfoTooltip,
  PrimaryButton,
  ProgressBar,
  RupeeInput,
  SecondaryButton,
  Skeleton,
  SkeletonCard,
  Slider,
  StatusPill,
  TextButton,
  Toast,
  TopBar,
  useToast,
} from "@/components";
import { formatINR, formatMonthLabel } from "@/lib/format";
import { usePakkaStore, type Allocation } from "@/lib/store";

const HORIZON_OPTIONS = [
  { value: "6-12", label: "6–12 mo" },
  { value: "12-24", label: "12–24 mo" },
  { value: "24-36", label: "24–36 mo" },
];

const ASSET_FOCUS_OPTIONS = [
  { value: "Savings", label: "Savings" },
  { value: "Debt fund", label: "Debt fund" },
  { value: "Equity fund", label: "Equity fund" },
  { value: "Gold", label: "Gold" },
];

const SAMPLE_ALLOCATION: Allocation = {
  Savings: 20,
  "Debt fund": 45,
  "Equity fund": 25,
  Gold: 10,
};

function Section({
  title,
  caption,
  children,
}: {
  title: string;
  caption?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <div>
        <h2 className="text-[14px] font-bold tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {caption ? (
          <p className="text-[12px] text-ink-muted">{caption}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export default function ComponentsPage() {
  const { state, hydrated, loadDemoUser, resetAll } = usePakkaStore();
  const { showToast } = useToast();

  const [primaryLoading, setPrimaryLoading] = useState(false);
  const [secondaryLoading, setSecondaryLoading] = useState(false);
  const [textLoading, setTextLoading] = useState(false);

  const [horizon, setHorizon] = useState("12-24");
  const [selectedAssets, setSelectedAssets] = useState<string[]>([
    "Savings",
    "Debt fund",
  ]);
  const [targetRupees, setTargetRupees] = useState(132300);
  const [sliderMonths, setSliderMonths] = useState(18);
  const [sliderSip, setSliderSip] = useState(6500);
  const [sheetOpen, setSheetOpen] = useState(false);

  const triggerLoading = (
    setter: React.Dispatch<React.SetStateAction<boolean>>,
    label: string
  ) => {
    setter(true);
    window.setTimeout(() => {
      setter(false);
      showToast(`${label} finished (simulated).`, "success");
    }, 1000);
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Component Library"
        subtitle="Pakka design system & states"
        backHref="/"
      />

      <main className="flex-1 space-y-6 px-4 py-4">
        <Section
          title="Design Tokens"
          caption="Color palette, Inter font, 16px card radius, 48px+ buttons"
        >
          <Card>
            <div className="grid grid-cols-3 gap-2.5 text-[11px] font-medium text-ink-secondary">
              {[
                { name: "Primary", hex: "#00A67E" },
                { name: "Ink", hex: "#1F2340" },
                { name: "Background", hex: "#F7F8FA" },
                { name: "Card", hex: "#FFFFFF" },
                { name: "Warning", hex: "#B7791F" },
                { name: "Danger", hex: "#C53030" },
              ].map((token) => (
                <div key={token.name} className="space-y-1">
                  <div
                    className="h-10 rounded-[10px] border border-line"
                    style={{ backgroundColor: token.hex }}
                  />
                  <p className="font-semibold text-ink">{token.name}</p>
                  <p className="tabular-nums text-ink-muted">{token.hex}</p>
                </div>
              ))}
            </div>
          </Card>
        </Section>

        <Section
          title="Buttons"
          caption="PrimaryButton, SecondaryButton, TextButton (min 48px tall)"
        >
          <Card className="space-y-3">
            <PrimaryButton
              loading={primaryLoading}
              loadingText="Saving..."
              onClick={() => triggerLoading(setPrimaryLoading, "Primary action")}
            >
              Approve Plan Change
            </PrimaryButton>
            <div className="grid grid-cols-2 gap-2.5">
              <PrimaryButton disabled>Disabled</PrimaryButton>
              <PrimaryButton
                loading
                loadingText="Loading"
                onClick={() => showToast("Busy state example", "info")}
              >
                Loading
              </PrimaryButton>
            </div>

            <div className="border-t border-[#F1F3F7] pt-3 space-y-2.5">
              <SecondaryButton
                loading={secondaryLoading}
                loadingText="Checking..."
                onClick={() =>
                  triggerLoading(setSecondaryLoading, "Secondary action")
                }
              >
                Preview Trade-off
              </SecondaryButton>
              <div className="grid grid-cols-2 gap-2.5">
                <SecondaryButton disabled>Disabled</SecondaryButton>
                <SecondaryButton
                  loading
                  loadingText="Loading"
                  onClick={() => showToast("Busy state example", "info")}
                >
                  Loading
                </SecondaryButton>
              </div>
            </div>

            <div className="border-t border-[#F1F3F7] pt-2 flex flex-wrap items-center justify-between gap-1">
              <TextButton
                loading={textLoading}
                loadingText="Updating..."
                onClick={() => triggerLoading(setTextLoading, "Text action")}
              >
                Explain math
              </TextButton>
              <TextButton disabled>Disabled</TextButton>
              <TextButton
                loading
                loadingText="Loading"
                onClick={() => showToast("Busy state example", "info")}
              >
                Loading
              </TextButton>
            </div>
          </Card>
        </Section>

        <Section title="Card" caption="16px radius with soft shadow">
          <Card interactive className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary-light text-primary">
              <Target className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[14px] font-bold text-ink">
                  Emergency Cushion
                </p>
                <StatusPill status="on_track" />
              </div>
              <p className="mt-1 text-[12px] text-ink-muted">
                Target {formatINR(120000)} • 6.0% assumed annual return
              </p>
            </div>
          </Card>
        </Section>

        <Section title="ChipGroup" caption="Single select and multi select">
          <Card className="space-y-4">
            <ChipGroup
              label="Goal horizon"
              options={HORIZON_OPTIONS}
              value={horizon}
              onChange={(val) => {
                setHorizon(val);
                showToast(`Selected ${val} months.`, "info");
              }}
            />
            <ChipGroup
              multiple
              label="Asset classes to inspect"
              options={ASSET_FOCUS_OPTIONS}
              value={selectedAssets}
              onChange={setSelectedAssets}
            />
          </Card>
        </Section>

        <Section
          title="RupeeInput"
          caption="Indian digit grouping (e.g. 1,32,300)"
        >
          <Card className="space-y-3">
            <RupeeInput
              label="Target goal amount"
              value={targetRupees}
              onChange={setTargetRupees}
              helperText={`Formatted value: ${formatINR(targetRupees)}`}
            />
            <RupeeInput
              label="Disabled example"
              value={45000}
              onChange={() => {}}
              disabled
            />
          </Card>
        </Section>

        <Section title="Slider" caption="Synced range slider with number box">
          <Card className="space-y-4">
            <Slider
              label="Time to goal"
              value={sliderMonths}
              onChange={setSliderMonths}
              min={6}
              max={36}
              step={1}
              unit="mo"
              helperText="Pakka supports goals between 6 and 36 months."
            />
            <Slider
              label="Monthly simulated saving"
              value={sliderSip}
              onChange={setSliderSip}
              min={1000}
              max={30000}
              step={500}
              prefix="₹"
              formatIndian
            />
          </Card>
        </Section>

        <Section title="ProgressBar & StatusPill" caption="Always labeled with text">
          <Card className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <StatusPill status="on_track" />
              <StatusPill status="needs_attention" />
              <StatusPill status="off_track" />
            </div>
            <div className="space-y-3">
              <ProgressBar
                label="Emergency Cushion"
                value={68}
                tone="primary"
                showPercent
              />
              <ProgressBar
                label="Work Laptop Upgrade"
                value={42}
                tone="warning"
                showPercent
              />
              <ProgressBar
                label="Vietnam Trip"
                value={19}
                tone="danger"
                showPercent
              />
            </div>
          </Card>
        </Section>

        <Section
          title="AllocationBar"
          caption="Only Savings, Debt fund, Equity fund, Gold"
        >
          <Card>
            <AllocationBar
              title="Example 20-month split"
              allocation={SAMPLE_ALLOCATION}
            />
            <div className="mt-3 flex items-center justify-between border-t border-[#F1F3F7] pt-2.5 text-[12px] text-ink-muted">
              <span className="inline-flex items-center gap-1">
                Assumed return: 7.4% p.a.
                <InfoTooltip
                  label="About assumed returns"
                  align="left"
                  content="Assumed returns are illustrative inputs used by deterministic formulas. They are not guaranteed and market values can fluctuate."
                />
              </span>
              <span className="font-semibold text-ink-secondary">
                No fund names
              </span>
            </div>
          </Card>
        </Section>

        <Section title="BottomSheet & Toast" caption="Interactive overlays">
          <Card className="space-y-3">
            <PrimaryButton onClick={() => setSheetOpen(true)}>
              Open Approval BottomSheet
            </PrimaryButton>
            <div className="grid grid-cols-2 gap-2">
              <SecondaryButton
                onClick={() =>
                  showToast("Plan saved locally (no real money moved).", "success")
                }
              >
                Success Toast
              </SecondaryButton>
              <SecondaryButton
                onClick={() =>
                  showToast("Goal needs ₹450/mo extra to stay on track.", "warning")
                }
              >
                Warning Toast
              </SecondaryButton>
            </div>
            <div className="space-y-2 pt-1">
              <Toast message="Inline success toast preview." tone="success" />
              <Toast message="Inline info toast preview." tone="info" />
              <Toast message="Inline warning toast preview." tone="warning" />
              <Toast message="Inline error toast preview." tone="error" />
            </div>
          </Card>
        </Section>

        <Section title="Skeleton Loader">
          <div className="space-y-3">
            <SkeletonCard lines={2} />
            <Card className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </Card>
          </div>
        </Section>

        <Section title="EmptyState">
          <EmptyState
            icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
            title="No goals added yet"
            description="Start by adding a goal 6–36 months away, or load the sample user to explore."
            actionLabel="Load Demo User"
            onAction={() => {
              loadDemoUser();
              showToast("Loaded Aarav demo profile.", "success");
            }}
          />
        </Section>

        <Section
          title="Live localStorage Store"
          caption="Verify loadDemoUser() and resetAll() persistence"
        >
          <Card className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div className="rounded-[12px] bg-background p-2.5">
                <p className="text-ink-muted">Profile</p>
                <p className="mt-0.5 font-semibold text-ink">
                  {hydrated ? (state.profile?.name ?? "None") : "Loading..."}
                </p>
              </div>
              <div className="rounded-[12px] bg-background p-2.5">
                <p className="text-ink-muted">Simulated month</p>
                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                  {formatMonthLabel(state.currentMonth)}
                </p>
              </div>
              <div className="rounded-[12px] bg-background p-2.5">
                <p className="text-ink-muted">Goals</p>
                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                  {state.goals.length}
                </p>
              </div>
              <div className="rounded-[12px] bg-background p-2.5">
                <p className="text-ink-muted">Plan versions</p>
                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                  {state.planVersions.length}
                </p>
              </div>
              <div className="rounded-[12px] bg-background p-2.5">
                <p className="text-ink-muted">Activity items</p>
                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                  {state.activityLog.length}
                </p>
              </div>
              <div className="rounded-[12px] bg-background p-2.5">
                <p className="text-ink-muted">Language</p>
                <p className="mt-0.5 font-semibold text-ink">
                  {state.language === "en"
                    ? "English"
                    : state.language === "hi"
                      ? "Hindi"
                      : "Hinglish"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <PrimaryButton
                onClick={() => {
                  loadDemoUser();
                  showToast("Demo user loaded to localStorage.", "success");
                }}
              >
                Load Demo User
              </PrimaryButton>
              <SecondaryButton
                leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                onClick={() => {
                  resetAll();
                  showToast("All local prototype data reset.", "info");
                }}
              >
                Reset All
              </SecondaryButton>
            </div>
          </Card>
        </Section>
      </main>

      <DisclaimerFooter />
      <BottomNav />

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Confirm simulated update"
        subtitle="Explicit approval required before any plan changes"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <SecondaryButton onClick={() => setSheetOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton
              onClick={() => {
                setSheetOpen(false);
                showToast("Simulated change approved.", "success");
              }}
            >
              Approve
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-3 text-[13px] leading-relaxed text-ink-secondary">
          <p>
            This is a simulation sheet showing how Pakka asks for explicit
            user approval before updating a plan.
          </p>
          <div className="rounded-[12px] bg-background p-3">
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Target amount</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatINR(targetRupees)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-ink-muted">Horizon</span>
              <span className="font-semibold text-ink tabular-nums">
                {sliderMonths} months
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-ink-muted">Monthly simulated saving</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatINR(sliderSip)}
              </span>
            </div>
          </div>
          <p className="text-[12px] text-ink-muted">
            No real money moves in this concept prototype.
          </p>
        </div>
      </BottomSheet>
    </div>
  );
}
