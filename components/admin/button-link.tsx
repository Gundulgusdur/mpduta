import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AdminIcon, type AdminIconName } from "./icons";

/**
 * Link bertampang tombol — satu sumber untuk link-button yang selama ini
 * ditulis manual (aksi header, aksi baris tabel, ekspor CSV, dll).
 *
 * Variant: primary (ink) / outline / ghost / danger.
 * Size:    xs (h-7, aksi baris tabel) / sm (h-8) / md (h-9, aksi header).
 */
export type AdminButtonVariant = "primary" | "outline" | "ghost" | "danger";
export type AdminButtonSize = "xs" | "sm" | "md";

const BASE =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors";

const VARIANTS: Record<AdminButtonVariant, string> = {
  primary: "bg-ink text-white hover:bg-neutral-800",
  outline:
    "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:text-neutral-900",
  ghost: "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800",
  danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
};

const SIZES: Record<AdminButtonSize, string> = {
  xs: "h-7 px-2 text-xs font-medium",
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-3.5 text-xs",
};

interface Props {
  href: string;
  variant?: AdminButtonVariant;
  size?: AdminButtonSize;
  icon?: AdminIconName;
  iconRight?: AdminIconName;
  /** Render <a target="_blank"> (mis. tautan WA / dashboard eksternal). */
  target?: string;
  download?: boolean;
  title?: string;
  /** Untuk tombol ikon-saja (tanpa teks terlihat). */
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

export function AdminButtonLink({
  href,
  variant = "outline",
  size = "md",
  icon,
  iconRight,
  target,
  download,
  title,
  ariaLabel,
  className,
  children,
}: Props) {
  const cls = cn(BASE, VARIANTS[variant], SIZES[size], className);
  const iconCls = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  const inner = (
    <>
      {icon ? <AdminIcon name={icon} className={cn(iconCls, "shrink-0")} /> : null}
      {children}
      {iconRight ? <AdminIcon name={iconRight} className={cn(iconCls, "shrink-0")} /> : null}
    </>
  );
  if (target) {
    return (
      <a
        href={href}
        target={target}
        rel="noopener noreferrer"
        download={download || undefined}
        title={title}
        aria-label={ariaLabel}
        className={cls}
      >
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} title={title} aria-label={ariaLabel} download={download || undefined} className={cls}>
      {inner}
    </Link>
  );
}
