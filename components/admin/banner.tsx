import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AdminIcon, type AdminIconName } from "./icons";

const TONES: Record<string, { cls: string; icon: AdminIconName }> = {
  success: { cls: "border-emerald-200 bg-emerald-50 text-emerald-800", icon: "check" },
  error: { cls: "border-red-200 bg-red-50 text-red-800", icon: "alert" },
  warning: { cls: "border-amber-200 bg-amber-50 text-amber-800", icon: "alert" },
  info: { cls: "border-sky-200 bg-sky-50 text-sky-800", icon: "clock" },
};

interface Props {
  tone?: keyof typeof TONES;
  children: ReactNode;
  className?: string;
}

/** Banner pesan admin (sukses / gagal / peringatan / info). */
export function AdminBanner({ tone = "info", children, className }: Props) {
  const t = TONES[tone] ?? TONES.info;
  return (
    <div
      role="status"
      className={cn("flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm", t.cls, className)}
    >
      <AdminIcon name={t.icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 leading-relaxed">{children}</div>
    </div>
  );
}
