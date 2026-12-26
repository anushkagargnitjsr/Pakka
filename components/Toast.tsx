"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

export type ToastTone = "success" | "info" | "warning" | "error";

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  durationMs?: number;
}

const TONE_STYLES: Record<
  ToastTone,
  { container: string; Icon: typeof Info }
> = {
  success: {
    container: "bg-ink text-white border-primary/50",
    Icon: CheckCircle2,
  },
  info: {
    container: "bg-ink text-white border-white/15",
    Icon: Info,
  },
  warning: {
    container: "bg-warning-light text-ink border-warning/40",
    Icon: AlertTriangle,
  },
  error: {
    container: "bg-danger-light text-danger border-danger/35",
    Icon: XCircle,
  },
};

export interface ToastProps {
  message: string;
  tone?: ToastTone;
  onDismiss?: () => void;
  className?: string;
}

export function Toast({
  message,
  tone = "success",
  onDismiss,
  className = "",
}: ToastProps) {
  const { container, Icon } = TONE_STYLES[tone];
  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        "flex items-center gap-2.5 rounded-[14px] border px-3.5 py-3 shadow-[0_8px_24px_rgba(31,35,64,0.18)]",
        container,
        className,
      ].join(" ")}
    >
      <Icon
        className={[
          "h-4 w-4 shrink-0",
          tone === "success" ? "text-[#38D3AD]" : "",
        ].join(" ")}
        aria-hidden="true"
      />
      <p className="flex-1 text-[13px] font-medium leading-snug">{message}</p>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full opacity-75 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone, durationMs?: number) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function ToastAutoItem({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(
      () => onDismiss(toast.id),
      toast.durationMs ?? 3000
    );
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.durationMs, onDismiss]);

  return (
    <Toast
      message={toast.message}
      tone={toast.tone}
      onDismiss={() => onDismiss(toast.id)}
    />
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "success", durationMs = 3000) => {
      const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone, durationMs }]);
    },
    []
  );

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 ? (
        <div className="pointer-events-none fixed bottom-[84px] left-1/2 z-[60] flex w-full max-w-[366px] -translate-x-1/2 flex-col gap-2 px-3">
          {toasts.map((toast) => (
            <div key={toast.id} className="pointer-events-auto">
              <ToastAutoItem toast={toast} onDismiss={dismissToast} />
            </div>
          ))}
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside <ToastProvider>");
  }
  return ctx;
}
