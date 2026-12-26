"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const PrimaryButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function PrimaryButton(
    {
      children,
      loading = false,
      loadingText,
      disabled = false,
      fullWidth = true,
      leftIcon,
      rightIcon,
      className = "",
      type = "button",
      ...props
    },
    ref
  ) {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading}
        className={[
          "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-button px-5 py-3 text-[15px] font-semibold tracking-[-0.01em] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2",
          fullWidth ? "w-full" : "w-auto",
          isDisabled
            ? "cursor-not-allowed bg-[#9ADBC9] text-ink/70 shadow-none"
            : "bg-primary-btn text-white shadow-[0_4px_12px_rgba(0,127,96,0.24)] hover:bg-primary-dark active:scale-[0.99]",
          className,
        ].join(" ")}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          <>
            {leftIcon}
            <span>{children}</span>
            {rightIcon}
          </>
        )}
      </button>
    );
  }
);

export const SecondaryButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function SecondaryButton(
    {
      children,
      loading = false,
      loadingText,
      disabled = false,
      fullWidth = true,
      leftIcon,
      rightIcon,
      className = "",
      type = "button",
      ...props
    },
    ref
  ) {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading}
        className={[
          "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-button border px-5 py-3 text-[15px] font-semibold tracking-[-0.01em] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2",
          fullWidth ? "w-full" : "w-auto",
          isDisabled
            ? "cursor-not-allowed border-line bg-[#F1F3F7] text-ink-muted"
            : "border-primary-btn/45 bg-white text-primary-dark hover:border-primary-dark hover:bg-primary-light/60 active:scale-[0.99]",
          className,
        ].join(" ")}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          <>
            {leftIcon}
            <span>{children}</span>
            {rightIcon}
          </>
        )}
      </button>
    );
  }
);

export const TextButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function TextButton(
    {
      children,
      loading = false,
      loadingText,
      disabled = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      className = "",
      type = "button",
      ...props
    },
    ref
  ) {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading}
        className={[
          "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-button px-3 py-2 text-[14px] font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          fullWidth ? "w-full" : "w-auto",
          isDisabled
            ? "cursor-not-allowed text-ink-muted/60"
            : "text-primary-dark hover:bg-primary-light/70 active:bg-primary-light",
          className,
        ].join(" ")}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          <>
            {leftIcon}
            <span>{children}</span>
            {rightIcon}
          </>
        )}
      </button>
    );
  }
);
