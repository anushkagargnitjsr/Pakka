import { describe, expect, it } from "vitest";
import {
  computeTargetAtPurchase,
  earliestDate,
  evaluateEvent,
  getAllocationForMonth,
  projectPath,
  requiredMonthly,
  roundUpToNext50,
  type EngineInput,
} from "@/lib/engine";

const aaravBase: EngineInput = {
  targetToday: 120000,
  horizonMonths: 24,
  priceInflationPct: 5,
  currentSavings: 40000,
  monthlyContribution: 3450,
  monthlyCapacity: 5000,
  incomeStability: "stable",
  riskComfort: "medium",
  hasEmergencyFund: true,
  assumedRates: { savings: 3, debt: 7 },
  currentMonth: 0,
};

describe("Pakka deterministic engine — Aarav benchmarks", () => {
  it("calculates inflation-adjusted target = 132300", () => {
    const target = computeTargetAtPurchase(120000, 24, 5);
    expect(Math.round(target)).toBe(132300);
  });

  it("projects Rs 3000 all savings for 24 months ≈ 116521", () => {
    const res = projectPath(
      { ...aaravBase, monthlyContribution: 3000 },
      { allocationOverride: { savings: 100, debt: 0, equity: 0, gold: 0 } }
    );
    expect(Math.round(res.endingBalance)).toBe(116521);
    expect(res.shortfall).toBeGreaterThan(0);
  });

  it("projects Rs 3000 all debt for 24 months ≈ 122707 (short)", () => {
    const res = projectPath(
      { ...aaravBase, monthlyContribution: 3000 },
      { allocationOverride: { savings: 0, debt: 100, equity: 0, gold: 0 } }
    );
    expect(Math.round(res.endingBalance)).toBe(122707);
    expect(res.shortfall).toBeGreaterThan(0);
    expect(res.status).not.toBe("on_track");
  });

  it("computes requiredMonthly with glide path = 3450, ending ≈ 132495", () => {
    const req = requiredMonthly(aaravBase);
    expect(req).toBe(3450);

    const res = projectPath({ ...aaravBase, monthlyContribution: req });
    expect(Math.round(res.endingBalance)).toBe(132495);
    expect(res.status).toBe("on_track");
  });

  it("matches balance at month 12 ≈ 85528 and month 18 ≈ 109524", () => {
    const res = projectPath({ ...aaravBase, monthlyContribution: 3450 });
    const m12 = res.schedule.find((r) => r.month === 12);
    const m18 = res.schedule.find((r) => r.month === 18);

    expect(m12).toBeDefined();
    expect(m18).toBeDefined();
    expect(Math.round(m12!.closingBalance)).toBe(85528);
    expect(Math.round(m18!.balanceWithAccrued)).toBe(109524);
  });

  it("handles price up 10% in year 1 then 5% in year 2: target 138600, new monthly 3950", () => {
    const newTarget = Math.round(120000 * 1.1 * 1.05);
    expect(newTarget).toBe(138600);

    const evalRes = evaluateEvent(aaravBase, {
      type: "PRICE_CHANGE",
      newTarget,
      effectiveMonth: 13,
    });
    expect(Math.round(evalRes.newPlan.targetAmount)).toBe(138600);
    expect(evalRes.options.map((o) => o.kind)).toEqual([
      "top_up_monthly",
      "push_date",
      "one_time_top_up",
      "cheaper_item",
    ]);
    expect(evalRes.options[0].monthlyContribution).toBe(3950);
  });

  it("handles rate change from month 7 (debt 6.5%, savings 2.75%): ends ≈ 131899 (short ≈ 401), new monthly 3500", () => {
    const evalRes = evaluateEvent(aaravBase, {
      type: "RATE_CHANGE",
      newDebt: 6.5,
      newSavings: 2.75,
      effectiveMonth: 7,
    });

    expect(Math.round(evalRes.newPlan.endingBalance)).toBe(131899);
    expect(Math.round(evalRes.gap)).toBe(401);
    expect(evalRes.doNothing).toBe(false);
    expect(evalRes.options[0].kind).toBe("top_up_monthly");
    expect(evalRes.options[0].monthlyContribution).toBe(3500);
  });

  it("handles income pause in months 13 and 14: new monthly from month 15 = 4150", () => {
    const evalRes = evaluateEvent(aaravBase, {
      type: "INCOME_PAUSE",
      months: 2,
      startMonth: 13,
    });

    expect(evalRes.reasonCodes).toContain("NO_FORCED_REDEMPTION");
    expect(evalRes.options[0].kind).toBe("top_up_monthly");
    expect(evalRes.options[0].monthlyContribution).toBe(4150);
  });

  it("handles 20% raise at month 12: optional 4140 reaches target by month 23", () => {
    const evalRes = evaluateEvent(aaravBase, {
      type: "INCOME_RAISE",
      pct: 20,
      effectiveMonth: 13,
    });

    expect(evalRes.doNothing).toBe(true);
    expect(evalRes.options).toHaveLength(1);
    expect(evalRes.options[0].kind).toBe("optional_boost");
    expect(evalRes.options[0].monthlyContribution).toBe(4140);
    expect(evalRes.options[0].reachedMonth).toBe(23);
  });
});

describe("Allocation rules, rounding, and warnings", () => {
  it("applies exact glide path by months remaining", () => {
    expect(
      getAllocationForMonth({
        monthsRemaining: 12,
        totalHorizonMonths: 24,
        incomeStability: "stable",
        riskComfort: "high",
        hasEmergencyFund: true,
      })
    ).toEqual({ savings: 0, debt: 100, equity: 0, gold: 0 });

    expect(
      getAllocationForMonth({
        monthsRemaining: 6,
        totalHorizonMonths: 24,
        incomeStability: "stable",
        riskComfort: "low",
        hasEmergencyFund: true,
      })
    ).toEqual({ savings: 50, debt: 50, equity: 0, gold: 0 });

    expect(
      getAllocationForMonth({
        monthsRemaining: 4,
        totalHorizonMonths: 24,
        incomeStability: "stable",
        riskComfort: "low",
        hasEmergencyFund: true,
      })
    ).toEqual({ savings: 50, debt: 50, equity: 0, gold: 0 });

    expect(
      getAllocationForMonth({
        monthsRemaining: 3,
        totalHorizonMonths: 24,
        incomeStability: "stable",
        riskComfort: "high",
        hasEmergencyFund: true,
      })
    ).toEqual({ savings: 100, debt: 0, equity: 0, gold: 0 });
  });

  it("allows up to 20% equity only for 25-36 mo + high + stable + emergency fund + >18 mo remaining", () => {
    // Eligible
    expect(
      getAllocationForMonth({
        monthsRemaining: 24,
        totalHorizonMonths: 30,
        incomeStability: "stable",
        riskComfort: "high",
        hasEmergencyFund: true,
      })
    ).toEqual({ savings: 0, debt: 80, equity: 20, gold: 0 });

    // Must be 0 once 18 months remain
    expect(
      getAllocationForMonth({
        monthsRemaining: 18,
        totalHorizonMonths: 30,
        incomeStability: "stable",
        riskComfort: "high",
        hasEmergencyFund: true,
      })
    ).toEqual({ savings: 0, debt: 100, equity: 0, gold: 0 });

    // Blocked when variable income
    expect(
      getAllocationForMonth({
        monthsRemaining: 28,
        totalHorizonMonths: 30,
        incomeStability: "variable",
        riskComfort: "high",
        hasEmergencyFund: true,
      }).equity
    ).toBe(0);

    // Blocked when no emergency fund
    expect(
      getAllocationForMonth({
        monthsRemaining: 28,
        totalHorizonMonths: 30,
        incomeStability: "stable",
        riskComfort: "high",
        hasEmergencyFund: false,
      }).equity
    ).toBe(0);

    // Blocked when riskComfort is medium
    expect(
      getAllocationForMonth({
        monthsRemaining: 28,
        totalHorizonMonths: 30,
        incomeStability: "stable",
        riskComfort: "medium",
        hasEmergencyFund: true,
      }).equity
    ).toBe(0);
  });

  it("warns when there is no emergency fund", () => {
    const res = projectPath({ ...aaravBase, hasEmergencyFund: false });
    expect(res.warnings.length).toBeGreaterThan(0);
    expect(res.warnings[0].toLowerCase()).toContain("emergency fund");
  });

  it("rounds up to the next Rs 50", () => {
    expect(roundUpToNext50(3400)).toBe(3400);
    expect(roundUpToNext50(3401)).toBe(3450);
    expect(roundUpToNext50(3449.9)).toBe(3450);
    expect(roundUpToNext50(0)).toBe(0);
  });

  it("computes earliestDate when monthly capacity is too low", () => {
    const res = earliestDate({ ...aaravBase, monthlyCapacity: 2500 });
    expect(res.achievable).toBe(true);
    expect(res.earliestMonth).not.toBeNull();
    expect(res.earliestMonth!).toBeGreaterThan(24);
    expect(res.extraMonths).toBe(res.earliestMonth! - 24);
  });
});

describe("Other event rules (market, tax, option guardrails)", () => {
  it("MARKET_DIP with 0 equity sets doNothing = true", () => {
    const evalRes = evaluateEvent(aaravBase, { type: "MARKET_DIP", pct: 15 });
    expect(evalRes.doNothing).toBe(true);
    expect(evalRes.options).toEqual([]);
    expect(evalRes.reasonCodes).toContain("NO_EQUITY_EXPOSURE");
  });

  it("MARKET_RALLY never adds equity and offers lock-in when balance covers target", () => {
    const normalRally = evaluateEvent(aaravBase, { type: "MARKET_RALLY", pct: 20 });
    expect(normalRally.reasonCodes).toContain("NO_EQUITY_ADDED");
    expect(normalRally.doNothing).toBe(true);

    const coveredRally = evaluateEvent(
      { ...aaravBase, currentSavings: 140000 },
      { type: "MARKET_RALLY", pct: 10 }
    );
    expect(coveredRally.reasonCodes).toContain("NO_EQUITY_ADDED");
    expect(coveredRally.options[0].kind).toBe("move_to_savings_and_stop");
  });

  it("TAX_CHANGE alters two-wheeler on-road price and never offers equity to catch up", () => {
    const evalRes = evaluateEvent(aaravBase, { type: "TAX_CHANGE", pricePct: 10 });
    expect(Math.round(evalRes.newPlan.targetAmount)).toBe(Math.round(132300 * 1.1));
    expect(evalRes.gap).toBeGreaterThan(0);
    expect(evalRes.reasonCodes).toContain("TWO_WHEELER_TAX_CHANGE");

    expect(evalRes.options.map((o) => o.kind)).toEqual([
      "top_up_monthly",
      "push_date",
      "one_time_top_up",
      "cheaper_item",
    ]);
    for (const opt of evalRes.options) {
      expect(opt.title.toLowerCase()).not.toContain("equity");
      expect(opt.detail.toLowerCase()).not.toContain("add equity");
    }
  });
});
