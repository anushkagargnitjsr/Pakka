import { createEmptyState, STORE_VERSION } from "./demo";
import type { PakkaState } from "./types";

export const STORAGE_KEY = "pakka_state_v1";

function isValidState(value: unknown): value is PakkaState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PakkaState>;
  return (
    typeof candidate.version === "number" &&
    Array.isArray(candidate.goals) &&
    Array.isArray(candidate.planVersions) &&
    Array.isArray(candidate.activityLog) &&
    (candidate.language === "en" ||
      candidate.language === "hi" ||
      candidate.language === "hi-en") &&
    typeof candidate.currentMonth === "string"
  );
}

export function loadStateFromStorage(storage?: Storage): PakkaState {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return createEmptyState();
  try {
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed: unknown = JSON.parse(raw);
    if (!isValidState(parsed) || parsed.version !== STORE_VERSION) {
      return createEmptyState();
    }
    return parsed;
  } catch {
    return createEmptyState();
  }
}

export function saveStateToStorage(state: PakkaState, storage?: Storage): void {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

export function clearStateFromStorage(storage?: Storage): void {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
}
