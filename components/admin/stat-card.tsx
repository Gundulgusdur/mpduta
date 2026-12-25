import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AdminIcon, type AdminIconName } from "./icons";

type Tone = "default" | "shopee" | "success" | "warning" | "danger";

const TONE_ICON: Record<Tone, string> = {
  default: "bg-neutral-100 text-neutral-600",
  shopee: "bg-shopee-light text-shopee",
  success: "bg-emerald-50 text-emerald-600",
  warning: "bg-amber-50 text-amber-600",
  danger: "bg-red-50 text-red-600",
};

interface Props {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: AdminIconName;
  tone?: Tone;
  href?: string;
  className?: string;
}

/** Kartu statistik dashboard/laporan. */
export function StatCard({ label, value, sub, icon, tone = "default", href, className }: Props) {
  const body = (
    <div
      className={cn(
        "flex h-full flex-col rounded-xl border border-neutral-200/80 bg-white p-4 transition-all",
        href && "hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-neutral-500">{label}</p>
        {icon ? (
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
              TONE_ICON[tone],
            )}
          >
            <AdminIcon name={icon} className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-neutral-900">{value}</p>
      {sub ? <p className="mt-0.5 text-[11px] leading-snug text-neutral-400">{sub}</p> : null}
    </div>
  );

  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}
