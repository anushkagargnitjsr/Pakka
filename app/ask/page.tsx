"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Flag,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  BottomNav,
  Card,
  DisclaimerFooter,
  SecondaryButton,
  Skeleton,
  TopBar,
  useToast,
} from "@/components";
import { DEFAULT_ASSUMED_RATES } from "@/lib/engine";
import { formatINR } from "@/lib/format";
import { usePakkaStore } from "@/lib/store";

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface EquityImpact {
  dipPct: number;
  currentSavings: number;
  afterDipBalance: number;
  lossAmount: number;
  projectedEndAfterDip: number;
  targetAmount: number;
  shortfallAfterDip: number;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  type?: "info" | "refused" | "handoff";
  impact?: EquityImpact | null;
  feedback?: "up" | "down" | null;
  reported?: boolean;
}

const SUGGESTED_CHIPS = [
  "Should I move to equity?",
  "Can I buy it sooner?",
  "What is a debt fund?",
  "My friend says exit now",
];

const CHAT_STORAGE_KEY = "pakka_ask_chat_v1";

export default function AskPage() {
  const { state, logActivity } = usePakkaStore();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);

  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const activeGoal = state.goals[0] ?? null;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatMessage[];
        if (Array.isArray(parsed)) setMessages(parsed);
      }
    } catch {
      // Ignore corrupt chat storage
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    if (win.SpeechRecognition || win.webkitSpeechRecognition) {
      setSpeechSupported(true);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage errors
    }
  }, [messages]);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    setErrorText(null);
    setLastQuestion(question);
    setInput("");

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: question,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const planSummary = activeGoal
        ? {
            goalName: activeGoal.name,
            targetAmount: activeGoal.targetAmount,
            currentSavings: activeGoal.currentSaved,
            horizonMonths: activeGoal.horizonMonths,
            monthlyContribution: activeGoal.monthlyContribution,
            status: activeGoal.status,
            allocation: {
              savings: activeGoal.allocation.Savings,
              debt: activeGoal.allocation["Debt fund"],
              equity: activeGoal.allocation["Equity fund"],
              gold: activeGoal.allocation.Gold,
            },
            assumedRates: {
              savings: activeGoal.assumedSavingsRatePct ?? DEFAULT_ASSUMED_RATES.savings,
              debt: activeGoal.assumedDebtRatePct ?? DEFAULT_ASSUMED_RATES.debt,
            },
            hasEmergencyFund: activeGoal.hasEmergencyFund ?? true,
          }
        : undefined;

      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          planSummary,
          language: state.language,
        }),
      });

      if (!response.ok) {
        const errData = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          errData?.error?.message || "Could not get an answer right now."
        );
      }

      const data = (await response.json()) as {
        answer: string;
        type: "info" | "refused" | "handoff";
        impact?: EquityImpact | null;
      };

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.answer,
        type: data.type,
        impact: data.impact ?? null,
        feedback: null,
        reported: false,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Network error. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = (id: string, value: "up" | "down") => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, feedback: m.feedback === value ? null : value } : m
      )
    );
    showToast(
      value === "up" ? "Thanks for the feedback!" : "Noted — we'll improve this answer.",
      "info"
    );
  };

  const handleReport = (msg: ChatMessage) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, reported: true } : m))
    );
    logActivity({
      type: "alert_resolved",
      title: "Reported an answer in Ask",
      detail: `Flagged assistant reply: "${msg.text.slice(0, 80)}..."`,
    });
    showToast("Report saved locally for review.", "warning");
  };

  const handleClearChat = () => {
    setMessages([]);
    setErrorText(null);
    setLastQuestion(null);
    try {
      window.localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast("Chat cleared.", "info");
  };

  const toggleMic = () => {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = state.language === "hi" ? "hi-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) {
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setListening(false);
        showToast("Could not hear clearly. Please type your question.", "warning");
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      showToast("Voice input could not start.", "warning");
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar
        title="Ask Pakka"
        subtitle={
          activeGoal ? `About: ${activeGoal.name}` : "General goal guidance only"
        }
        backHref="/home"
        rightSlot={
          messages.length > 0 ? (
            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-pill border border-line bg-white px-2.5 text-[11px] font-semibold text-ink-secondary hover:border-danger/40 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear chat</span>
            </button>
          ) : undefined
        }
      />

      <main className="flex flex-1 flex-col justify-between gap-4 px-4 py-4">
        <div className="space-y-3">
          {/* Suggested chips */}
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => sendQuestion(chip)}
                className="min-h-[38px] rounded-pill border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink-secondary transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Welcome hint when empty */}
          {messages.length === 0 ? (
            <Card className="space-y-1.5">
              <p className="text-[14px] font-bold text-ink">
                Ask anything about your plan
              </p>
              <p className="text-[12px] leading-relaxed text-ink-muted">
                All numbers come strictly from the deterministic engine. Pakka
                refuses stock tips, F&amp;O, crypto, loans to invest, and market
                predictions.
              </p>
            </Card>
          ) : null}

          {/* Messages */}
          <div className="space-y-3">
            {messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-[16px] rounded-br-[4px] bg-ink px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              const isRefused = msg.type === "refused";
              const isHandoff = msg.type === "handoff";

              return (
                <div key={msg.id} className="space-y-1.5">
                  <Card
                    className={[
                      "space-y-2.5",
                      isRefused
                        ? "border-danger/35 bg-danger-light/60"
                        : isHandoff
                          ? "border-ink/25 bg-[#EEF0F8]"
                          : "border-[#EFF1F6] bg-white",
                    ].join(" ")}
                  >
                    {isRefused ? (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-danger">
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                        <span>Outside Pakka&apos;s guardrails</span>
                      </div>
                    ) : isHandoff ? (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink">
                        <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Human adviser recommended</span>
                      </div>
                    ) : null}

                    <p className="text-[13px] leading-relaxed text-ink">
                      {msg.text}
                    </p>

                    {msg.impact ? (
                      <div className="rounded-[12px] bg-white/90 border border-danger/20 p-2.5 text-[12px] space-y-1">
                        <p className="font-bold text-ink">
                          If equity fell {msg.impact.dipPct}% (engine check):
                        </p>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Balance drop</span>
                          <span className="font-semibold text-danger tabular-nums">
                            -{formatINR(msg.impact.lossAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Projected end</span>
                          <span className="font-semibold text-ink tabular-nums">
                            {formatINR(msg.impact.projectedEndAfterDip)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Shortfall vs target</span>
                          <span className="font-semibold text-danger tabular-nums">
                            {formatINR(msg.impact.shortfallAfterDip)}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between border-t border-black/5 pt-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleFeedback(msg.id, "up")}
                          aria-label="Helpful answer"
                          className={[
                            "flex h-8 w-8 items-center justify-center rounded-full transition-colors",
                            msg.feedback === "up"
                              ? "bg-primary-light text-primary"
                              : "text-ink-muted hover:bg-background hover:text-ink",
                          ].join(" ")}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFeedback(msg.id, "down")}
                          aria-label="Unhelpful answer"
                          className={[
                            "flex h-8 w-8 items-center justify-center rounded-full transition-colors",
                            msg.feedback === "down"
                              ? "bg-danger-light text-danger"
                              : "text-ink-muted hover:bg-background hover:text-ink",
                          ].join(" ")}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={msg.reported}
                        onClick={() => handleReport(msg)}
                        className="inline-flex items-center gap-1 rounded-pill px-2 py-1 text-[11px] font-semibold text-ink-muted hover:bg-background hover:text-danger disabled:opacity-60"
                      >
                        <Flag className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {msg.reported ? "Reported" : "Report a wrong answer"}
                        </span>
                      </button>
                    </div>
                  </Card>
                </div>
              );
            })}

            {loading ? (
              <Card className="space-y-2">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-1/2" />
              </Card>
            ) : null}

            {errorText ? (
              <Card className="space-y-2.5 border-danger/35 bg-danger-light/60">
                <p className="text-[13px] font-medium text-danger">
                  {errorText}
                </p>
                {lastQuestion ? (
                  <SecondaryButton onClick={() => sendQuestion(lastQuestion)}>
                    Try again
                  </SecondaryButton>
                ) : null}
              </Card>
            ) : null}
          </div>
        </div>

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="flex items-center gap-2 rounded-card border border-line bg-white p-2 shadow-card"
        >
          {speechSupported ? (
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? "Stop voice input" : "Speak question"}
              className={[
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors",
                listening
                  ? "border-danger bg-danger-light text-danger"
                  : "border-line bg-background text-ink-secondary hover:text-primary",
              ].join(" ")}
            >
              {listening ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          ) : null}

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your goal..."
            className="min-h-[44px] min-w-0 flex-1 bg-transparent px-2 text-[14px] text-ink placeholder:text-ink-muted focus:outline-none"
          />

          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            aria-label="Send question"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] bg-primary px-3.5 text-[13px] font-semibold text-white hover:bg-primary-dark disabled:cursor-not-allowed disabled:bg-[#9ADBC9]"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="ask" />
    </div>
  );
}
