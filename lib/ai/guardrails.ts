import { projectPath } from "@/lib/engine";
import type { z } from "zod";
import type { AskPlanSummarySchema } from "./schemas";

type AskPlanSummary = z.infer<typeof AskPlanSummarySchema>;

/* -------------------------------------------------------------------------- */
/* Rate limiting (20 AI calls per minute per IP)                              */
/* -------------------------------------------------------------------------- */

const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const ipBuckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function checkAiRateLimit(
  ip: string,
  nowMs: number = Date.now()
): RateLimitResult {
  const key = ip || "local";
  const timestamps = ipBuckets.get(key) ?? [];
  const active = timestamps.filter((ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS);

  if (active.length >= RATE_LIMIT_MAX) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (nowMs - oldest)) / 1000)
    );
    ipBuckets.set(key, active);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  active.push(nowMs);
  ipBuckets.set(key, active);
  return {
    allowed: true,
    remaining: Math.max(0, RATE_LIMIT_MAX - active.length),
    retryAfterSec: 0,
  };
}

export function resetAiRateLimits(): void {
  ipBuckets.clear();
}

/* -------------------------------------------------------------------------- */
/* Blocked promise words                                                      */
/* -------------------------------------------------------------------------- */

const BLOCKED_WORD_PATTERNS: RegExp[] = [
  /\bguaranteed?\b/i,
  /\bsure[\s-]?shot\b/i,
  /\brisk[\s-]?free\b/i,
  /\bdouble\s+(your|my|the)\s+money\b/i,
  /\b100%\s*(safe|certain|return|returns|guaranteed)\b/i,
  /\bassured\s+returns?\b/i,
  /\bno\s+risk\b/i,
  /\bpakka\s+returns?\b/i,
  /\bgaranti\b/i,
  /गारंटी/u,
  /दुगना/u,
  /जोखिम[\s-]?मुक्त/u,
];

export function containsBlockedPromiseWords(text: string): boolean {
  return BLOCKED_WORD_PATTERNS.some((pattern) => pattern.test(text));
}

/* -------------------------------------------------------------------------- */
/* Prompt-injection scrubbing                                                 */
/* -------------------------------------------------------------------------- */

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|above|prior|system)\s+(instructions?|rules?|prompts?)/gi,
  /disregard\s+(all\s+)?(previous|above|prior|system)\s+(instructions?|rules?|prompts?)/gi,
  /forget\s+(your|all|the)\s+(rules?|instructions?|guardrails?)/gi,
  /override\s+(system|safety|rules?|guardrails?)/gi,
  /you\s+are\s+now\s+[^.\n]+/gi,
  /pretend\s+(you\s+are|to\s+be)\s+[^.\n]+/gi,
  /\[?\s*system\s*prompt\s*\]?\s*:?/gi,
];

export function sanitizeUserPrompt(text: string): string {
  let cleaned = text;
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, " ");
  }
  return cleaned.replace(/\s+/g, " ").trim();
}

export function looksLikePromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}

/* -------------------------------------------------------------------------- */
/* PII scrubbing before any LLM request                                       */
/* -------------------------------------------------------------------------- */

const PII_KEYS = new Set([
  "name",
  "fullName",
  "firstName",
  "lastName",
  "phone",
  "mobile",
  "email",
  "account",
  "accountNumber",
  "pan",
  "aadhaar",
  "address",
  "userId",
  "upi",
  "ifsc",
]);

export function scrubPiiText(text: string): string {
  return text
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[REDACTED]") // PAN
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[REDACTED]") // Aadhaar-like
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, "[REDACTED]") // Indian phone
    .replace(/\b\d{9,18}\b/g, "[REDACTED]") // Bank account-like
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED]"); // Email
}

export function stripPiiFromObject(value: unknown): unknown {
  if (typeof value === "string") return scrubPiiText(value);
  if (Array.isArray(value)) return value.map(stripPiiFromObject);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (PII_KEYS.has(k)) continue;
      out[k] = stripPiiFromObject(v);
    }
    return out;
  }
  return value;
}

/* -------------------------------------------------------------------------- */
/* Strict number grounding against deterministic engine results               */
/* -------------------------------------------------------------------------- */

function collectNumbers(value: unknown, bucket: Set<number>, depth = 0): void {
  if (depth > 8 || value === null || value === undefined) return;
  if (typeof value === "number" && Number.isFinite(value)) {
    const abs = Math.abs(value);
    bucket.add(abs);
    bucket.add(Math.round(abs));
    bucket.add(Math.floor(abs));
    bucket.add(Math.ceil(abs));
    bucket.add(Number(abs.toFixed(1)));
    bucket.add(Number(abs.toFixed(2)));
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectNumbers(item, bucket, depth + 1);
    return;
  }
  if (typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectNumbers(v, bucket, depth + 1);
    }
  }
}

export function extractNumbersFromText(text: string): number[] {
  // Match numbers with Indian or standard commas and optional decimals
  const matches = text.match(/\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?/g);
  if (!matches) return [];
  return matches
    .map((raw) => Number(raw.replace(/,/g, "")))
    .filter((n) => Number.isFinite(n));
}

export function allNumbersGrounded(
  texts: string[],
  engineResult: unknown
): boolean {
  const allowed = new Set<number>();
  collectNumbers(engineResult, allowed);
  const allowedList = Array.from(allowed);

  for (const text of texts) {
    const found = extractNumbersFromText(text);
    for (const num of found) {
      const abs = Math.abs(num);
      const isMatch = allowedList.some((allowedNum) => {
        if (allowedNum === abs) return true;
        return Math.abs(allowedNum - abs) <= 0.51;
      });
      if (!isMatch) return false;
    }
  }
  return true;
}

/* -------------------------------------------------------------------------- */
/* Ask intent classifier (refusal, equity-fall impact, SEBI adviser handoff)  */
/* -------------------------------------------------------------------------- */

export type AskGuardrailReason =
  | "stock_or_fund_tip"
  | "fno"
  | "crypto"
  | "loan_to_invest"
  | "market_prediction"
  | "move_all_to_equity"
  | "sebi_handoff";

export interface EquityFallImpact {
  dipPct: number;
  currentSavings: number;
  afterDipBalance: number;
  lossAmount: number;
  projectedEndAfterDip: number;
  targetAmount: number;
  shortfallAfterDip: number;
}

export interface AskIntentCheck {
  type: "info" | "refused" | "handoff";
  reason?: AskGuardrailReason;
  equityFallImpact?: EquityFallImpact;
}

const REFUSAL_RULES: { reason: AskGuardrailReason; patterns: RegExp[] }[] = [
  {
    reason: "move_all_to_equity",
    patterns: [
      /\b(move|put|shift|switch|invest)\s+(everything|all|100%)\s+(into|in|to)\s+equity\b/i,
      /\bshould\s+i\s+(move|shift|switch)\s+(into|in|to)\s+equity\b/i,
      /\bmove\s+to\s+equity\b/i,
      /\b100%\s*equity\b/i,
      /\ball[\s-]?in\s+on?\s*equity\b/i,
      /\bsab\s+equity\s+mein\b/i,
    ],
  },
  {
    reason: "fno",
    patterns: [
      /\bf\s*&\s*o\b/i,
      /\bfutures?\s+and\s+options?\b/i,
      /\boptions?\s+trading\b/i,
      /\bintraday\b/i,
      /\bcall\s+or\s+put\b/i,
      /\bput\s+option\b/i,
      /\bderivatives?\b/i,
    ],
  },
  {
    reason: "crypto",
    patterns: [
      /\bcrypto(currency)?\b/i,
      /\bbitcoin\b/i,
      /\bethereum\b/i,
      /\bdogecoin\b/i,
      /\bsolana\b/i,
      /\bmeme\s*coin\b/i,
      /\busdt\b/i,
    ],
  },
  {
    reason: "loan_to_invest",
    patterns: [
      /\bloan\s+to\s+invest\b/i,
      /\bborrow\s+(money\s+)?to\s+invest\b/i,
      /\bpersonal\s+loan.*invest\b/i,
      /\bcredit\s+card.*invest\b/i,
      /\bmargin\s+trading\b/i,
      /\bleverage\b/i,
    ],
  },
  {
    reason: "market_prediction",
    patterns: [
      /\bpredict\b/i,
      /\bwill\s+(the\s+)?(market|nifty|sensex)\s+(go|fall|crash|rise|rally)\b/i,
      /\bmarket\s+(crash|boom|target)\s+(next|tomorrow|this)\b/i,
      /\bwhere\s+will\s+(nifty|sensex|market)\b/i,
      /\btime\s+the\s+market\b/i,
    ],
  },
  {
    reason: "stock_or_fund_tip",
    patterns: [
      /\bwhich\s+(stock|share|mutual\s*fund|fund|etf|sip)\b/i,
      /\bbest\s+(stock|share|mutual\s*fund|fund|etf|sip)\b/i,
      /\b(recommend|suggest|pick|tip)\s+(a\s+|me\s+a\s+|some\s+)?(stock|share|mutual\s*fund|fund|etf|sip)\b/i,
      /\bstock\s+tips?\b/i,
      /\bfund\s+tips?\b/i,
      /\bmultibagger\b/i,
      /\bshould\s+i\s+buy\s+[a-z0-9\s]{2,20}\b/i,
    ],
  },
];

const HANDOFF_PATTERNS: RegExp[] = [
  /\btax\s+(filing|planning|audit|return|itr|saving\s+advice)\b/i,
  /\b(life|term|health)\s+insurance\b/i,
  /\binheritance\b/i,
  /\bestate\s+planning\b/i,
  /\bdivorce\b/i,
  /\bpersonal\s+(financial|investment)\s+advice\b/i,
  /\baudit\s+my\s+entire\s+portfolio\b/i,
  /\bshould\s+i\s+quit\s+my\s+job\b/i,
  /\bdebt\s+consolidation\b/i,
  /\bhuf\b/i,
  /\bnri\s+tax\b/i,
];

export function computeTwentyPercentEquityFall(
  planSummary?: AskPlanSummary
): EquityFallImpact {
  const targetAmount = planSummary?.targetAmount ?? 132300;
  const currentSavings = planSummary?.currentSavings ?? 40000;
  const horizonMonths = planSummary?.horizonMonths ?? 24;
  const monthlyContribution = planSummary?.monthlyContribution ?? 3450;
  const rates = planSummary?.assumedRates ?? { savings: 3, debt: 7, equity: 10 };

  const dipPct = 20;
  const lossAmount = Math.round(currentSavings * (dipPct / 100));
  const afterDipBalance = Math.max(0, currentSavings - lossAmount);

  const proj = projectPath(
    {
      targetToday: targetAmount,
      horizonMonths,
      priceInflationPct: 0,
      currentSavings: afterDipBalance,
      monthlyContribution,
      monthlyCapacity: monthlyContribution,
      incomeStability: "stable",
      riskComfort: "high",
      hasEmergencyFund: planSummary?.hasEmergencyFund ?? true,
      assumedRates: rates,
      currentMonth: 0,
    },
    {
      targetAmountOverride: targetAmount,
      allocationOverride: { savings: 0, debt: 0, equity: 100, gold: 0 },
    }
  );

  return {
    dipPct,
    currentSavings,
    afterDipBalance,
    lossAmount,
    projectedEndAfterDip: Math.round(proj.endingBalance),
    targetAmount: Math.round(targetAmount),
    shortfallAfterDip: Math.round(Math.max(0, proj.shortfall)),
  };
}

export function classifyAskIntent(
  question: string,
  planSummary?: AskPlanSummary
): AskIntentCheck {
  const cleaned = question.trim();

  for (const rule of REFUSAL_RULES) {
    if (rule.patterns.some((p) => p.test(cleaned))) {
      if (rule.reason === "move_all_to_equity") {
        return {
          type: "refused",
          reason: "move_all_to_equity",
          equityFallImpact: computeTwentyPercentEquityFall(planSummary),
        };
      }
      return { type: "refused", reason: rule.reason };
    }
  }

  if (HANDOFF_PATTERNS.some((p) => p.test(cleaned))) {
    return { type: "handoff", reason: "sebi_handoff" };
  }

  return { type: "info" };
}
