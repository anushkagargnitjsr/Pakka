"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileText,
  History,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  AllocationBar,
  BottomNav,
  BottomSheet,
  Card,
  ChipGroup,
  DisclaimerFooter,
  EmptyState,
  PrimaryButton,
  TopBar,
  useToast,
} from "@/components";
import { formatINR, formatMonthLabel } from "@/lib/format";
import { usePakkaStore, type Allocation } from "@/lib/store";

type TimelineFilter = "all" | "plans" | "approvals" | "events";

interface TimelineEntry {
  id: string;
  kind: "plan" | "approval" | "rejection" | "event";
  title: string;
  subtitle: string;
  dateLabel: string;
  timestamp: string;
  reason: string;
  amount?: number;
  allocation?: Allocation;
  badgeText: string;
}

export default function ActivityPage() {
  const { state, loadDemoUser } = usePakkaStore();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [selected, setSelected] = useState<TimelineEntry | null>(null);

  const entries = useMemo<TimelineEntry[]>(() => {
    const items: TimelineEntry[] = [];

    for (const plan of state.planVersions) {
      const firstAlloc = Object.values(plan.allocationsByGoal)[0];
      items.push({
        id: `pv-${plan.id}`,
        kind: "plan",
        title: `Plan version ${plan.version}`,
        subtitle: plan.summary,
        dateLabel: formatMonthLabel(plan.simulatedMonth),
        timestamp: plan.createdAt,
        reason: plan.reason,
        amount: plan.totalMonthlyContribution,
        allocation: firstAlloc,
        badgeText: plan.approvedByUser ? "Approved" : "Draft",
      });
    }

    for (const act of state.activityLog) {
      const isRejection =
        act.title.toLowerCase().includes("kept current") ||
        act.title.toLowerCase().includes("declined");
      const isApproval =
        act.type === "plan_approved" ||
        act.title.toLowerCase().includes("approved");

      items.push({
        id: `act-${act.id}`,
        kind: isRejection ? "rejection" : isApproval ? "approval" : "event",
        title: act.title,
        subtitle: act.detail,
        dateLabel: formatMonthLabel(act.simulatedMonth),
        timestamp: act.timestamp,
        reason: act.detail,
        amount: act.amount,
        badgeText: isRejection
          ? "Kept current"
          : isApproval
            ? "Approval"
            : "Event",
      });
    }

    return items.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [state.planVersions, state.activityLog]);

  const filtered = useMemo(() => {
    if (filter === "all") return entries;
    if (filter === "plans") return entries.filter((e) => e.kind === "plan");
    if (filter === "approvals") {
      return entries.filter(
        (e) => e.kind === "approval" || e.kind === "rejection"
      );
    }
    return entries.filter((e) => e.kind === "event");
  }, [entries, filter]);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Activity"
        subtitle={`${entries.length} recorded items`}
        backHref="/home"
      />

      <main className="flex-1 space-y-4 px-4 py-4">
        <ChipGroup
          options={[
            { value: "all", label: "All" },
            { value: "plans", label: "Plans" },
            { value: "approvals", label: "Approvals" },
            { value: "events", label: "Events" },
          ]}
          value={filter}
          onChange={(val) => setFilter(val as TimelineFilter)}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6" aria-hidden="true" />}
            title="No activity here yet"
            description="Plan versions, demo events, approvals, and rejections appear here automatically."
            actionLabel="Load Demo (Aarav)"
            onAction={() => {
              loadDemoUser();
              showToast("Loaded Aarav's demo timeline.", "success");
            }}
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((entry) => {
              const Icon =
                entry.kind === "plan"
                  ? FileText
                  : entry.kind === "approval"
                    ? CheckCircle2
                    : entry.kind === "rejection"
                      ? XCircle
                      : Sparkles;
              const badgeColor =
                entry.kind === "rejection"
                  ? "bg-warning-light text-warning"
                  : entry.kind === "approval" || entry.kind === "plan"
                    ? "bg-primary-light text-primary-dark"
                    : "bg-background text-ink-secondary";

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelected(entry)}
                  className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-card"
                >
                  <Card interactive className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-ink-secondary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px] font-bold leading-snug text-ink">
                          {entry.title}
                        </p>
                        <span
                          className={`shrink-0 rounded-pill px-2 py-0.5 text-[10px] font-semibold ${badgeColor}`}
                        >
                          {entry.badgeText}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-[12px] leading-relaxed text-ink-secondary">
                        {entry.reason}
                      </p>
                      <div className="flex items-center justify-between pt-0.5 text-[11px] text-ink-muted tabular-nums">
                        <span>{entry.dateLabel}</span>
                        {typeof entry.amount === "number" ? (
                          <span className="font-semibold text-primary">
                            {formatINR(entry.amount)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                </button>
              );
            })}
          </div>
        )}
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="activity" />

      <BottomSheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title ?? "Details"}
        subtitle={selected ? `${selected.badgeText} • ${selected.dateLabel}` : ""}
        footer={
          <PrimaryButton onClick={() => setSelected(null)}>Close</PrimaryButton>
        }
      >
        {selected ? (
          <div className="space-y-3 text-[13px] text-ink-secondary">
            <div className="rounded-[12px] bg-background p-3 space-y-1.5">
              <p>
                <strong className="text-ink">Reason / summary:</strong>{" "}
                {selected.reason}
              </p>
              <p>
                <strong className="text-ink">Recorded:</strong>{" "}
                {new Date(selected.timestamp).toLocaleString("en-IN")}
              </p>
              {typeof selected.amount === "number" ? (
                <p>
                  <strong className="text-ink">Amount (simulated):</strong>{" "}
                  <span className="tabular-nums">
                    {formatINR(selected.amount)}
                  </span>
                </p>
              ) : null}
            </div>

            {selected.allocation ? (
              <AllocationBar
                title="Plan split"
                allocation={selected.allocation}
              />
            ) : null}
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
