"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, MicOff } from "lucide-react";
import {
  BottomNav,
  Card,
  ChipGroup,
  DisclaimerFooter,
  PrimaryButton,
  ProgressBar,
  TopBar,
  useToast,
} from "@/components";
import {
  loadOnboardingDraft,
  patchOnboardingDraft,
} from "@/lib/store/onboarding";
import { usePakkaStore, type GoalCategory } from "@/lib/store";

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

const GOAL_CHIPS: {
  value: string;
  label: string;
  category: GoalCategory;
  example: string;
}[] = [
  { value: "Bike", label: "Bike", category: "vehicle", example: "Bike 2 saal mein, 1.2 lakh" },
  { value: "Laptop", label: "Laptop", category: "gadget", example: "Laptop 12 months mein, 80,000" },
  { value: "Camera", label: "Camera", category: "gadget", example: "Camera in 15 months, 65,000" },
  { value: "Course", label: "Course", category: "education", example: "Course in 9 months, 45,000" },
  { value: "Trip", label: "Trip", category: "travel", example: "Trip in 18 months, 90,000" },
  {
    value: "Sibling's wedding",
    label: "Sibling's wedding",
    category: "wedding",
    example: "Sibling's wedding in 24 months, 1.5 lakh",
  },
  {
    value: "Rent deposit",
    label: "Rent deposit",
    category: "relocation",
    example: "Rent deposit in 8 months, 60,000",
  },
  { value: "Other", label: "Other", category: "other", example: "My goal in 12 months, 50,000" },
];

export default function OnboardingGoalPage() {
  const router = useRouter();
  const { state } = usePakkaStore();
  const { showToast } = useToast();

  const [sentence, setSentence] = useState("");
  const [selectedChip, setSelectedChip] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [recognitionRef, setRecognitionRef] =
    useState<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const draft = loadOnboardingDraft();
    setSentence(draft.sentence);
    if (draft.goalName) {
      const match = GOAL_CHIPS.find(
        (c) => c.label.toLowerCase() === draft.goalName.toLowerCase()
      );
      if (match) setSelectedChip(match.value);
    }

    if (typeof window !== "undefined") {
      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      if (win.SpeechRecognition || win.webkitSpeechRecognition) {
        setSpeechSupported(true);
      }
    }
  }, []);

  const handleSentenceChange = (value: string) => {
    setSentence(value);
    setError("");
    patchOnboardingDraft({ sentence: value });
  };

  const handleChipSelect = (chipValue: string) => {
    setSelectedChip(chipValue);
    setError("");
    const chip = GOAL_CHIPS.find((c) => c.value === chipValue);
    if (!chip) return;

    const nextSentence = sentence.trim().length === 0 ? chip.example : sentence;
    setSentence(nextSentence);
    patchOnboardingDraft({
      sentence: nextSentence,
      goalName: chip.value === "Other" ? "" : chip.label,
      category: chip.category,
    });
  };

  const toggleMic = () => {
    if (!speechSupported || typeof window === "undefined") return;

    if (listening && recognitionRef) {
      recognitionRef.stop();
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
      const recognition = new Ctor();
      recognition.lang = state.language === "hi" ? "hi-IN" : "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) {
          const combined = sentence.trim()
            ? `${sentence.trim()} ${transcript}`
            : transcript;
          handleSentenceChange(combined);
          showToast("Voice note added.", "success");
        }
      };
      recognition.onerror = () => {
        setListening(false);
        showToast("Could not hear clearly. Please type your goal.", "warning");
      };
      recognition.onend = () => {
        setListening(false);
      };

      setRecognitionRef(recognition);
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      showToast("Voice input could not start on this browser.", "warning");
    }
  };

  const handleUnderstand = async () => {
    const trimmed = sentence.trim();
    if (trimmed.length < 3) {
      setError("Tell us what you are saving for and roughly how much or by when.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/parse-goal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          language: state.language,
        }),
      });

      if (!response.ok) {
        setError("We could not read that sentence right now. Please try again.");
        setLoading(false);
        return;
      }

      const data = (await response.json()) as {
        goalName: string | null;
        category: GoalCategory | null;
        targetToday: number | null;
        horizonMonths: number | null;
        missingFields: string[];
        confidence: number;
      };

      const existing = loadOnboardingDraft();
      const chosenChip = GOAL_CHIPS.find((c) => c.value === selectedChip);

      patchOnboardingDraft({
        sentence: trimmed,
        goalName:
          data.goalName ??
          (chosenChip && chosenChip.value !== "Other"
            ? chosenChip.label
            : existing.goalName),
        category: data.category ?? chosenChip?.category ?? existing.category ?? "other",
        targetToday: data.targetToday ?? existing.targetToday ?? 0,
        horizonMonths:
          data.horizonMonths !== null
            ? Math.min(36, Math.max(6, data.horizonMonths))
            : existing.horizonMonths || 24,
        missingFields: data.missingFields ?? [],
        parseConfidence: data.confidence ?? 0,
      });

      router.push("/onboarding/confirm");
    } catch {
      setError("Something went wrong. Please check your text and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <TopBar title="Your goal" subtitle="Step 2 of 5" backHref="/" />
      <div className="px-4 pt-2.5">
        <ProgressBar value={40} size="sm" label="Step 2 of 5" />
      </div>

      <main className="flex flex-1 flex-col justify-between gap-5 px-4 py-5">
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <label
                htmlFor="goal-sentence"
                className="text-[16px] font-bold leading-snug text-ink"
              >
                What do you want, and by when?
              </label>
              {speechSupported ? (
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={listening ? "Stop voice input" : "Speak your goal"}
                  className={[
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    listening
                      ? "border-danger bg-danger-light text-danger"
                      : "border-primary/40 bg-primary-light text-primary hover:border-primary",
                  ].join(" ")}
                >
                  {listening ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              ) : null}
            </div>

            <textarea
              id="goal-sentence"
              rows={3}
              value={sentence}
              onChange={(e) => handleSentenceChange(e.target.value)}
              placeholder="Bike 2 saal mein, 1.2 lakh"
              aria-invalid={Boolean(error)}
              className={[
                "w-full resize-none rounded-button border bg-white px-3.5 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2",
                error
                  ? "border-danger focus:ring-danger/20"
                  : "border-line focus:border-primary focus:ring-primary/20",
              ].join(" ")}
            />

            {error ? (
              <p className="text-[12px] font-medium text-danger">{error}</p>
            ) : (
              <div className="flex items-center justify-between gap-2 text-[12px] text-ink-muted">
                <span>Example: &ldquo;Bike 2 saal mein, 1.2 lakh&rdquo;</span>
                <button
                  type="button"
                  onClick={() => handleSentenceChange("Bike 2 saal mein, 1.2 lakh")}
                  className="font-semibold text-primary hover:underline shrink-0"
                >
                  Use example
                </button>
              </div>
            )}
          </Card>

          <Card>
            <ChipGroup
              label="Or pick a quick goal"
              options={GOAL_CHIPS.map((c) => ({ value: c.value, label: c.label }))}
              value={selectedChip}
              onChange={handleChipSelect}
            />
          </Card>
        </div>

        <PrimaryButton
          loading={loading}
          loadingText="Understanding your goal..."
          onClick={handleUnderstand}
        >
          Understand my goal
        </PrimaryButton>
      </main>

      <DisclaimerFooter />
      <BottomNav activeTab="home" />
    </div>
  );
}
