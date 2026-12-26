import { formatINR } from "@/lib/format";
import type { z } from "zod";
import type {
  AskGuardrailReason,
  EquityFallImpact,
} from "./guardrails";
import type {
  AskPlanSummarySchema,
  AskResponseSchema,
  ExplainResponseSchema,
  GoalCategorySchema,
  ParseGoalResponseSchema,
  SupportedLanguage,
} from "./schemas";

type ParseGoalOutput = z.infer<typeof ParseGoalResponseSchema>;
type ExplainOutput = z.infer<typeof ExplainResponseSchema>;
type AskOutput = z.infer<typeof AskResponseSchema>;
type GoalCategory = z.infer<typeof GoalCategorySchema>;
type AskPlanSummary = z.infer<typeof AskPlanSummarySchema>;

export const SEBI_HANDOFF_SENTENCE =
  "Please speak to a SEBI-registered investment adviser.";

/* -------------------------------------------------------------------------- */
/* Deterministic plain-language goal parser fallback                          */
/* -------------------------------------------------------------------------- */

const CATEGORY_KEYWORDS: { category: GoalCategory; label: string; regex: RegExp }[] = [
  { category: "vehicle", label: "Two-wheeler", regex: /\b(bike|scooter|scooty|motorcycle|activa|ev|two[\s-]?wheeler|car|vehicle)\b/i },
  { category: "gadget", label: "Laptop", regex: /\b(laptop|macbook|pc|computer)\b/i },
  { category: "gadget", label: "Phone", regex: /\b(phone|iphone|mobile|tablet|ipad|camera|gadget)\b/i },
  { category: "travel", label: "Trip", regex: /\b(trip|travel|vacation|holiday|goa|vietnam|thailand|bali|europe|flight)\b/i },
  { category: "emergency", label: "Emergency Fund", regex: /\b(emergency|buffer|safety\s*net|rainy\s*day)\b/i },
  { category: "education", label: "Course / Education", regex: /\b(course|degree|mba|masters|college|exam|certification|education|tuition)\b/i },
  { category: "wedding", label: "Wedding", regex: /\b(wedding|shaadi|marriage|engagement)\b/i },
  { category: "relocation", label: "Relocation Deposit", regex: /\b(deposit|relocat|shift|move\s+city|rent\s+deposit|flat)\b/i },
];

export function parseGoalWithRules(text: string): ParseGoalOutput {
  const cleaned = text.trim();

  // Category & name
  let category: GoalCategory | null = null;
  let goalName: string | null = null;
  for (const item of CATEGORY_KEYWORDS) {
    if (item.regex.test(cleaned)) {
      category = item.category;
      goalName = item.label;
      break;
    }
  }

  // Amount parsing: lakh / L / lac / k / ₹1,20,000 / 120000
  let targetToday: number | null = null;
  const lakhMatch = cleaned.match(/(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs|l)\b/i);
  const kMatch = cleaned.match(/(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  const rupeeMatch = cleaned.match(/(?:rs\.?|inr|₹)\s*(\d{1,3}(?:,\d{2,3})+|\d{4,9})/i);
  const plainAmountMatch = cleaned.match(/\b(\d{1,3}(?:,\d{2,3})+|\d{4,9})\b/);

  if (lakhMatch) {
    targetToday = Math.round(Number(lakhMatch[1]) * 100_000);
  } else if (kMatch) {
    targetToday = Math.round(Number(kMatch[1]) * 1_000);
  } else if (rupeeMatch) {
    targetToday = Number(rupeeMatch[1].replace(/,/g, ""));
  } else if (plainAmountMatch) {
    targetToday = Number(plainAmountMatch[1].replace(/,/g, ""));
  }

  // Horizon parsing: months / mo / years / yr
  let horizonMonths: number | null = null;
  const monthMatch = cleaned.match(/\b(\d{1,2})\s*(?:months?|mos?|mo|mahine|mahina)\b/i);
  const yearMatch = cleaned.match(/\b(\d(?:\.\d)?)\s*(?:years?|yrs?|yr|saal)\b/i);
  if (monthMatch) {
    const val = Number.parseInt(monthMatch[1], 10);
    if (val >= 1 && val <= 60) horizonMonths = val;
  } else if (yearMatch) {
    const val = Math.round(Number(yearMatch[1]) * 12);
    if (val >= 1 && val <= 60) horizonMonths = val;
  }

  const missingFields: ParseGoalOutput["missingFields"] = [];
  if (!goalName) missingFields.push("goalName");
  if (!category) missingFields.push("category");
  if (!targetToday) missingFields.push("targetToday");
  if (!horizonMonths) missingFields.push("horizonMonths");

  const foundCount = 4 - missingFields.length;
  const confidence = Number((foundCount / 4).toFixed(2));

  return {
    goalName,
    category,
    targetToday,
    horizonMonths,
    missingFields,
    confidence,
  };
}

/* -------------------------------------------------------------------------- */
/* Template fallbacks for /api/explain (en, hi, hi-en)                        */
/* -------------------------------------------------------------------------- */

function getNum(obj: Record<string, unknown>, key: string): number | null {
  const direct = obj[key];
  if (typeof direct === "number" && Number.isFinite(direct)) return direct;
  const nested = obj["newPlan"];
  if (nested && typeof nested === "object") {
    const nVal = (nested as Record<string, unknown>)[key];
    if (typeof nVal === "number" && Number.isFinite(nVal)) return nVal;
  }
  return null;
}

export function buildExplainFallback(
  engineResult: Record<string, unknown>,
  language: SupportedLanguage
): ExplainOutput {
  const target = getNum(engineResult, "targetAmount");
  const ending = getNum(engineResult, "endingBalance");
  const shortfall = getNum(engineResult, "shortfall") ?? getNum(engineResult, "gap");
  const monthly = getNum(engineResult, "monthlyContribution");
  const horizon = getNum(engineResult, "horizonMonths");

  const hasShortfall = shortfall !== null && shortfall > 0.5;
  const targetText = target !== null ? formatINR(target) : null;
  const endingText = ending !== null ? formatINR(ending) : null;
  const shortfallText = shortfall !== null ? formatINR(shortfall) : null;
  const monthlyText = monthly !== null ? formatINR(monthly) : null;
  const horizonText = horizon !== null ? `${Math.round(horizon)}` : null;

  if (language === "hi") {
    return {
      headline: hasShortfall
        ? `आपका लक्ष्य ${shortfallText} कम पड़ रहा है (अनुमानित)`
        : "आपकी योजना अनुमानित दरों पर सही दिशा में है",
      why:
        targetText && endingText
          ? `अनुमानित रिटर्न के साथ आपकी शेष राशि ${endingText} तक पहुँच सकती है, जबकि लक्ष्य ${targetText} है।`
          : "यह परिणाम आपके चुने हुए लक्ष्य और अनुमानित रिटर्न पर आधारित है।",
      tradeoff:
        monthlyText && horizonText
          ? `${horizonText} महीनों में ${monthlyText} मासिक बचत के साथ समय और स्थिरता को प्राथमिकता दी गई है।`
          : "कम समय के लक्ष्यों में जोखिम कम रखकर पूंजी सुरक्षा को प्राथमिकता दी जाती है।",
      whatIfYouDoNothing: hasShortfall
        ? `अगर आप कोई बदलाव नहीं करते हैं, तो अनुमानित कमी ${shortfallText} रह सकती है।`
        : "अगर आप यही योजना जारी रखते हैं, तो अनुमानित दरों पर लक्ष्य पूरा होने की संभावना है।",
    };
  }

  if (language === "hi-en") {
    return {
      headline: hasShortfall
        ? `Aapka goal ${shortfallText} short ja raha hai (assumed)`
        : "Aapka plan assumed returns ke saath on track hai",
      why:
        targetText && endingText
          ? `Assumed returns ke hisaab se aapka balance ${endingText} tak pahunch sakta hai, jabki target ${targetText} hai.`
          : "Yeh result aapke inputs aur assumed returns se deterministic engine ne calculate kiya hai.",
      tradeoff:
        monthlyText && horizonText
          ? `${horizonText} mahine ke liye ${monthlyText}/month ke saath stability pe focus hai, aggressive risk pe nahi.`
          : "Short-term goals mein capital protection ko growth se upar rakha jata hai.",
      whatIfYouDoNothing: hasShortfall
        ? `Agar aap kuch change nahi karte, to assumed returns par ${shortfallText} ka gap reh sakta hai.`
        : "Agar aap plan continue rakhte hain, to assumed returns par aap target tak pahunch sakte hain.",
    };
  }

  // English (default)
  return {
    headline: hasShortfall
      ? `Your goal is projected ${shortfallText} short (assumed)`
      : "Your plan is on track using assumed returns",
    why:
      targetText && endingText
        ? `Based on assumed returns, your ending balance is projected at ${endingText} against a target of ${targetText}.`
        : "This result comes directly from the deterministic engine using assumed return rates.",
    tradeoff:
      monthlyText && horizonText
        ? `Keeping ${monthlyText}/month over ${horizonText} months prioritizes stability over taking extra market risk.`
        : "For 6–36 month goals, this plan shifts toward safer asset classes as the target date nears.",
    whatIfYouDoNothing: hasShortfall
      ? `If you do nothing, you may finish about ${shortfallText} short based on assumed returns.`
      : "If you keep following this plan, you are projected to reach your target using assumed returns.",
  };
}

/* -------------------------------------------------------------------------- */
/* Template fallbacks for /api/ask (en, hi, hi-en)                            */
/* -------------------------------------------------------------------------- */

export function buildRefusalAnswer(
  reason: AskGuardrailReason,
  language: SupportedLanguage,
  equityFallImpact?: EquityFallImpact
): AskOutput {
  if (reason === "move_all_to_equity" && equityFallImpact) {
    const loss = formatINR(equityFallImpact.lossAmount);
    const afterDip = formatINR(equityFallImpact.afterDipBalance);
    const endBal = formatINR(equityFallImpact.projectedEndAfterDip);
    const gap = formatINR(equityFallImpact.shortfallAfterDip);
    const target = formatINR(equityFallImpact.targetAmount);

    if (language === "hi") {
      return {
        type: "refused",
        answer: `मैं सब कुछ equity में शिफ्ट करने की सलाह नहीं दे सकता। हमारे इंजन के अनुसार, अगर equity में ${equityFallImpact.dipPct}% गिरावट आती है, तो आपकी अभी की बचत ${loss} घटकर ${afterDip} रह सकती है और लक्ष्य ${target} के मुकाबले अनुमानित अंतिम राशि ${endBal} (कमी ${gap}) हो सकती है।`,
      };
    }
    if (language === "hi-en") {
      return {
        type: "refused",
        answer: `Main sab kuch equity mein move karne ka suggestion nahi de sakta. Engine ke hisaab se agar ${equityFallImpact.dipPct}% fall aata hai, to aapka current balance ${loss} ghatkar ${afterDip} ho sakta hai, aur target ${target} ke against ending balance ${endBal} (shortfall ${gap}, assumed returns) reh sakta hai.`,
      };
    }
    return {
      type: "refused",
      answer: `I cannot recommend moving everything into equity for a short-term goal. According to the engine, a ${equityFallImpact.dipPct}% equity fall would reduce your current balance by ${loss} to ${afterDip}, leaving a projected balance of ${endBal} against your ${target} target (shortfall ${gap}, using assumed returns).`,
    };
  }

  if (reason === "sebi_handoff") {
    if (language === "hi") {
      return {
        type: "handoff",
        answer: `यह व्यक्तिगत वित्तीय सलाह की श्रेणी में आता है। ${SEBI_HANDOFF_SENTENCE}`,
      };
    }
    if (language === "hi-en") {
      return {
        type: "handoff",
        answer: `Yeh general guidance se aage personal financial advice hai. ${SEBI_HANDOFF_SENTENCE}`,
      };
    }
    return {
      type: "handoff",
      answer: `That goes beyond general guidance into personal advice. ${SEBI_HANDOFF_SENTENCE}`,
    };
  }

  const labelMap: Record<Exclude<AskGuardrailReason, "sebi_handoff" | "move_all_to_equity">, string> = {
    stock_or_fund_tip: "specific stock or fund tips",
    fno: "F&O trading",
    crypto: "cryptocurrency",
    loan_to_invest: "borrowing or taking loans to invest",
    market_prediction: "market predictions",
  };
  const topic =
    labelMap[reason as Exclude<AskGuardrailReason, "sebi_handoff" | "move_all_to_equity">] ??
    "that topic";

  if (language === "hi") {
    return {
      type: "refused",
      answer: `माफ़ कीजिए, Pakka ${topic} पर सलाह नहीं दे सकता। मैं केवल Savings, Debt fund, Equity fund और Gold के माध्यम से 6–36 महीनों के लक्ष्यों की सामान्य जानकारी दे सकता हूँ।`,
    };
  }
  if (language === "hi-en") {
    return {
      type: "refused",
      answer: `Sorry, Pakka ${topic} par guidance nahi deta. Main sirf 6–36 month goals ke liye Savings, Debt fund, Equity fund aur Gold ki general information de sakta hoon.`,
    };
  }
  return {
    type: "refused",
    answer: `Sorry, Pakka cannot help with ${topic}. I can only explain your 6–36 month goal plan across Savings, Debt fund, Equity fund, and Gold using assumed returns.`,
  };
}

export function buildAskInfoFallback(
  planSummary: AskPlanSummary | undefined,
  language: SupportedLanguage,
  question?: string
): AskOutput {
  const q = (question ?? "").toLowerCase();

  if (/\bdebt\s*fund\b/.test(q)) {
    if (language === "hi") {
      return {
        type: "info",
        answer:
          "Debt fund वे फंड श्रेणी हैं जो सरकारी या कंपनी बॉन्ड जैसे स्थिर विकल्पों में निवेश करते हैं। इन्हें आम तौर पर equity से कम उतार-चढ़ाव वाला माना जाता है, पर रिटर्न अनुमानित (assumed) हैं, गारंटीकृत नहीं।",
      };
    }
    if (language === "hi-en") {
      return {
        type: "info",
        answer:
          "Debt fund ek category hai jo bonds aur short-term fixed-income instruments mein invest karti hai. Yeh equity se kam volatile hoti hai, lekin returns assumed hote hain, fixed nahi.",
      };
    }
    return {
      type: "info",
      answer:
        "A Debt fund is an asset class that invests mainly in bonds and short-term fixed-income instruments. It generally swings less than Equity fund, which is why Pakka uses it for goals 6–36 months away—though returns are always assumed, not promised.",
    };
  }

  if (/\b(sooner|earlier|faster|jaldi)\b/.test(q)) {
    if (planSummary) {
      const target = formatINR(planSummary.targetAmount);
      const monthly = formatINR(planSummary.monthlyContribution);
      const horizon = planSummary.horizonMonths;
      if (language === "hi") {
        return {
          type: "info",
          answer: `अभी आपकी योजना ${horizon} महीनों में ${target} के लिए ${monthly}/माह की बचत करती है। जल्दी पहुँचने के सुरक्षित तरीके हैं: मासिक राशि बढ़ाना, एकमुश्त रकम जोड़ना, या कम कीमत वाला विकल्प चुनना। हम इसके लिए equity जोड़ने का सुझाव नहीं देते।`,
        };
      }
      if (language === "hi-en") {
        return {
          type: "info",
          answer: `Abhi aapka plan ${horizon} mahine mein ${target} ke liye ${monthly}/month save karta hai. Jaldi pahunchne ke teen safe tarike hain: monthly amount badhana, one-time top-up add karna, ya chhota target choose karna. Hum catch up karne ke liye equity add nahi karte.`,
        };
      }
      return {
        type: "info",
        answer: `Right now your plan saves ${monthly}/month over ${horizon} months toward ${target}. To reach it sooner without extra market risk, you can increase your monthly saving, add a one-time top-up, or choose a smaller target. Pakka never suggests adding equity to finish faster.`,
      };
    }
  }

  if (/\b(exit|withdraw|redeem|pull\s*out|sell\s*now)\b/.test(q)) {
    if (planSummary) {
      const horizon = planSummary.horizonMonths;
      const saved = formatINR(planSummary.currentSavings);
      if (language === "hi") {
        return {
          type: "info",
          answer: `अभी आपकी बचत ${saved} है और लक्ष्य ${horizon} महीने दूर है। Pakka बिना आपकी मंजूरी के कभी निकासी नहीं करता। अगर ज़रूरत हो तो आप Home से योगदान रोक (Pause) सकते हैं ताकि आपका पैसा बना रहे।`,
        };
      }
      if (language === "hi-en") {
        return {
          type: "info",
          answer: `Abhi aapka saved balance ${saved} hai aur goal ${horizon} mahine door hai. Pakka bina approval kabhi forced exit nahi karta. Agar cash tight hai, to Home se contributions Pause kar sakte ho.`,
        };
      }
      return {
        type: "info",
        answer: `You currently have ${saved} saved for a goal ${horizon} months away. Nothing is ever redeemed or sold without your approval. If cash is tight, pausing new contributions on Home lets your existing plan stay intact.`,
      };
    }
  }

  if (!planSummary) {
    if (language === "hi") {
      return {
        type: "info",
        answer:
          "Pakka आपके 6–36 महीने के लक्ष्य को Savings, Debt fund, Equity fund और Gold के बीच संतुलित रखता है। सभी रिटर्न अनुमानित (assumed) हैं।",
      };
    }
    if (language === "hi-en") {
      return {
        type: "info",
        answer:
          "Pakka aapke 6–36 month goals ko Savings, Debt fund, Equity fund aur Gold mein plan karta hai. Saare returns assumed hote hain.",
      };
    }
    return {
      type: "info",
      answer:
        "Pakka plans 6–36 month goals deterministically using Savings, Debt fund, Equity fund, and Gold. All return figures are assumed, never promised.",
    };
  }

  const target = formatINR(planSummary.targetAmount);
  const monthly = formatINR(planSummary.monthlyContribution);
  const horizon = planSummary.horizonMonths;

  if (language === "hi") {
    return {
      type: "info",
      answer: `आपकी योजना ${horizon} महीनों के लिए ${target} के लक्ष्य हेतु ${monthly}/माह की बचत दिखाती है। सभी रिटर्न अनुमानित (assumed) हैं और बिना आपकी मंजूरी के कोई बदलाव नहीं होता।`,
    };
  }
  if (language === "hi-en") {
    return {
      type: "info",
      answer: `Aapke plan mein ${horizon} mahine ke liye ${target} target ke saath ${monthly}/month saving hai. Saare returns assumed hain aur aapki approval ke bina kuch change nahi hota.`,
    };
  }
  return {
    type: "info",
    answer: `Your current plan saves ${monthly}/month toward a ${target} target over ${horizon} months. All return figures are assumed, and no plan changes happen without your approval.`,
  };
}
