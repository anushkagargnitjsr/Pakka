import { NextResponse } from "next/server";
import { z } from "zod";

export const LanguageSchema = z.enum(["en", "hi", "hi-en"]).default("en");
export type SupportedLanguage = z.infer<typeof LanguageSchema>;

export const GoalCategorySchema = z.enum([
  "emergency",
  "travel",
  "gadget",
  "education",
  "wedding",
  "vehicle",
  "relocation",
  "other",
]);

export const IncomeStabilitySchema = z.enum(["stable", "variable"]);
export const RiskComfortSchema = z.enum(["low", "medium", "high"]);

export const AssumedRatesSchema = z
  .object({
    savings: z.number().min(0).max(20).default(3),
    debt: z.number().min(0).max(25).default(7),
    equity: z.number().min(0).max(30).optional(),
    gold: z.number().min(0).max(25).optional(),
  })
  .default({ savings: 3, debt: 7 });

export const ParseGoalRequestSchema = z.object({
  text: z.string().trim().min(2, "Please describe your goal.").max(600),
  language: LanguageSchema.optional(),
});

export const ParseGoalResponseSchema = z.object({
  goalName: z.string().nullable(),
  category: GoalCategorySchema.nullable(),
  targetToday: z.number().positive().nullable(),
  horizonMonths: z.number().int().min(1).max(60).nullable(),
  missingFields: z.array(
    z.enum(["goalName", "category", "targetToday", "horizonMonths"])
  ),
  confidence: z.number().min(0).max(1),
});

export const PlanProfileSchema = z.object({
  monthlyCapacity: z.number().min(0).max(10_000_000),
  incomeStability: IncomeStabilitySchema,
  riskComfort: RiskComfortSchema,
  hasEmergencyFund: z.boolean(),
});

export const PlanGoalSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  category: GoalCategorySchema.optional(),
  targetToday: z.number().positive().max(100_000_000),
  horizonMonths: z.number().int().min(6).max(36),
  priceInflationPct: z.number().min(0).max(30).default(5),
  currentSavings: z.number().min(0).max(100_000_000).default(0),
  monthlyContribution: z.number().min(0).max(10_000_000).optional(),
  assumedRates: AssumedRatesSchema.optional(),
  currentMonth: z.number().int().min(0).max(36).default(0),
});

export const PlanRequestSchema = z.object({
  profile: PlanProfileSchema,
  goal: PlanGoalSchema,
});

export const EngineInputSchema = z.object({
  targetToday: z.number().positive().max(100_000_000),
  horizonMonths: z.number().int().min(1).max(60),
  priceInflationPct: z.number().min(0).max(30),
  currentSavings: z.number().min(0).max(100_000_000),
  monthlyContribution: z.number().min(0).max(10_000_000),
  monthlyCapacity: z.number().min(0).max(10_000_000),
  incomeStability: IncomeStabilitySchema,
  riskComfort: RiskComfortSchema,
  hasEmergencyFund: z.boolean(),
  assumedRates: AssumedRatesSchema,
  currentMonth: z.number().int().min(0).max(60).default(0),
});

export const EngineEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("MARKET_DIP"),
    pct: z.number().min(0).max(100),
    effectiveMonth: z.number().int().min(1).max(60).optional(),
  }),
  z.object({
    type: z.literal("MARKET_RALLY"),
    pct: z.number().min(0).max(200),
    effectiveMonth: z.number().int().min(1).max(60).optional(),
  }),
  z.object({
    type: z.literal("PRICE_CHANGE"),
    newTarget: z.number().positive().max(200_000_000),
    isFinalTarget: z.boolean().optional(),
    effectiveMonth: z.number().int().min(1).max(60).optional(),
  }),
  z.object({
    type: z.literal("RATE_CHANGE"),
    newDebt: z.number().min(0).max(25),
    newSavings: z.number().min(0).max(20),
    effectiveMonth: z.number().int().min(1).max(60).optional(),
  }),
  z.object({
    type: z.literal("INCOME_RAISE"),
    pct: z.number().min(0).max(500),
    effectiveMonth: z.number().int().min(1).max(60).optional(),
  }),
  z.object({
    type: z.literal("INCOME_PAUSE"),
    months: z.number().int().min(1).max(36),
    startMonth: z.number().int().min(1).max(60).optional(),
  }),
  z.object({
    type: z.literal("TAX_CHANGE"),
    pricePct: z.number().min(-50).max(100),
    effectiveMonth: z.number().int().min(1).max(60).optional(),
  }),
]);

export const EventRequestSchema = z.object({
  plan: EngineInputSchema,
  event: EngineEventSchema,
});

export const ExplainRequestSchema = z.object({
  engineResult: z.record(z.string(), z.unknown()),
  language: LanguageSchema.optional(),
});

export const ExplainResponseSchema = z.object({
  headline: z.string().min(1),
  why: z.string().min(1),
  tradeoff: z.string().min(1),
  whatIfYouDoNothing: z.string().min(1),
});

export const AskPlanSummarySchema = z.object({
  goalName: z.string().optional(),
  targetAmount: z.number().min(0),
  currentSavings: z.number().min(0),
  horizonMonths: z.number().int().min(1).max(60),
  monthlyContribution: z.number().min(0),
  projectedBalance: z.number().min(0).optional(),
  shortfall: z.number().min(0).optional(),
  status: z.enum(["on_track", "needs_attention", "off_track"]).optional(),
  allocation: z
    .object({
      savings: z.number().min(0).max(100),
      debt: z.number().min(0).max(100),
      equity: z.number().min(0).max(100),
      gold: z.number().min(0).max(100),
    })
    .optional(),
  assumedRates: AssumedRatesSchema.optional(),
  hasEmergencyFund: z.boolean().optional(),
});

export const AskRequestSchema = z.object({
  question: z.string().trim().min(2, "Please enter a question.").max(600),
  planSummary: AskPlanSummarySchema.optional(),
  language: LanguageSchema.optional(),
});

export const AskResponseSchema = z.object({
  answer: z.string().min(1),
  type: z.enum(["info", "refused", "handoff"]),
});

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "BAD_JSON"
  | "INTERNAL_ERROR";

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  details?: unknown,
  headers?: HeadersInit
) {
  const body: ApiErrorBody = {
    error: details !== undefined ? { code, message, details } : { code, message },
  };
  return NextResponse.json(body, { status, headers });
}

export async function parseJsonBody(
  request: Request
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: apiError(400, "BAD_JSON", "Request body must be valid JSON."),
    };
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "local";
}
