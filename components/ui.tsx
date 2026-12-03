"use client";

import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { LoaderCircle } from "lucide-react";

const BUTTON_VARIANTS = {
  primary:
    "bg-primary text-canvas shadow-glow hover:bg-primary-bright border-transparent",
  secondary:
    "bg-surface-raised text-text border-border hover:border-border-strong hover:bg-surface-hover",
  ghost:
    "bg-transparent text-text-muted border-transparent hover:bg-white-subtle",
  success:
    "bg-success text-canvas shadow-success hover:bg-success-bright border-transparent",
} as const;

const BUTTON_SIZES = {
  sm: "h-9 px-3.5 text-xs rounded-lg",
  md: "h-11 px-4 text-sm rounded-xl",
  lg: "h-13 px-5 text-sm rounded-xl",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

/** Shared class builder so anchors/links can match a real Button. */
export function buttonClass({
  variant = "primary",
  size = "md",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return `inline-flex shrink-0 items-center justify-center gap-2 border font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-45 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  loading = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}) {
  return (
    <button
      className={buttonClass({ variant, size, className })}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
  onPointerMove,
  onPointerLeave,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      "--glass-x",
      `${event.clientX - bounds.left}px`
    );
    event.currentTarget.style.setProperty(
      "--glass-y",
      `${event.clientY - bounds.top}px`
    );
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.removeProperty("--glass-x");
    event.currentTarget.style.removeProperty("--glass-y");
    onPointerLeave?.(event);
  };

  return (
    <div
      className={`glass-card rounded-[1.15rem] border border-border bg-surface shadow-card ${className}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
  className?: string;
}) {
  const tones = {
    neutral: "border-border bg-white-subtle text-text-muted",
    primary: "border-primary-border bg-primary-subtle text-primary-soft",
    success: "border-success-border bg-success-subtle text-success-soft",
    warning: "border-warning-border bg-warning-subtle text-warning-soft",
    danger: "border-danger-border bg-danger-subtle text-danger-soft",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function TextInput({
  label,
  hint,
  icon,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className="mb-2 block text-xs font-semibold text-text-muted">
          {label}
        </span>
      )}
      <span className="relative block">
        {icon && (
          <span className="absolute inset-y-0 left-3.5 grid place-items-center text-text-dim">
            {icon}
          </span>
        )}
        <input
          className={`h-12 w-full rounded-xl border border-border bg-canvas px-4 text-sm text-text outline-none transition placeholder:text-text-dim focus:border-primary focus:ring-2 focus:ring-primary-subtle disabled:opacity-55 ${icon ? "pl-11" : ""}`}
          {...props}
        />
      </span>
      {hint && <span className="mt-2 block text-xs text-text-dim">{hint}</span>}
    </label>
  );
}

export function Progress({
  value,
  tone = "primary",
}: {
  value: number;
  tone?: "primary" | "success" | "warning";
}) {
  const tones = {
    primary: "bg-primary",
    success: "bg-success",
    warning: "bg-warning",
  };

  return (
    <div className="h-2 overflow-hidden rounded-full bg-white-subtle">
      <div
        className={`h-full rounded-full transition-all ${tones[tone]}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex min-w-0 flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary-soft">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl font-semibold tracking-tight text-text md:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-muted">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function Stat({
  label,
  value,
  detail,
  icon,
  tone = "primary",
}: {
  label: string;
  value: string;
  detail?: string;
  icon: ReactNode;
  tone?: "primary" | "success" | "warning";
}) {
  const tones = {
    primary: "bg-primary-subtle text-primary-soft",
    success: "bg-success-subtle text-success-soft",
    warning: "bg-warning-subtle text-warning-soft",
  };

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-text-muted">{label}</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-text">
            {value}
          </p>
          {detail && <p className="mt-1 text-xs text-text-dim">{detail}</p>}
        </div>
        <span
          className={`grid size-10 place-items-center rounded-xl ${tones[tone]}`}
        >
          {icon}
        </span>
      </div>
    </Card>
  );
}

export function Segmented({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: string;
  onChange: (item: string) => void;
}) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-border bg-canvas p-1">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onChange(item)}
          className={`min-h-9 shrink-0 rounded-lg px-3.5 text-xs font-semibold transition ${
            value === item
              ? "bg-surface-raised text-text shadow-sm"
              : "text-text-muted hover:text-text"
          }`}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
