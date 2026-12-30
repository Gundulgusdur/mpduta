"use client";

import type { ButtonHTMLAttributes, MouseEvent } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

type Variant = "primary" | "accent" | "outline" | "danger" | "ghost";
type Size = "xs" | "sm" | "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 disabled:pointer-events-none disabled:opacity-60";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-neutral-800",
  accent: "bg-shopee text-white hover:bg-shopee-dark",
  outline: "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:text-neutral-900",
  danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  ghost: "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800",
};

const SIZES: Record<Size, string> = {
  xs: "h-7 px-2 text-xs",
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
  lg: "h-10 px-5 text-sm",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  confirm?: string;
  pendingText?: string;
  variant?: Variant;
  size?: Size;
}

/** Tombol submit dengan status pending (useFormStatus) + konfirmasi opsional. */
export function SubmitButton({
  children,
  className,
  confirm,
  pendingText = "Memproses…",
  variant = "primary",
  size = "md",
  onClick,
  type,
  disabled,
  ...props
}: Props) {
  const { pending } = useFormStatus();

  function handleClick(e: MouseEvent<HTMLButtonElement>) {
    if (confirm && !window.confirm(confirm)) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  }

  return (
    <button
      type={type ?? "submit"}
      disabled={pending || disabled}
      onClick={handleClick}
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      {...props}
    >
      {pending ? pendingText : children}
    </button>
  );
}
