import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Kelas field form standar panel admin — satu sumber kebenaran
 * (menggantikan `inputCls`/`labelCls`/`selectCls` yang dulu ditulis
 * ulang di ±10 file).
 *
 * - `fieldInputCls`   : input & select DI DALAM FORM (lebar penuh).
 * - `fieldSelectCls`  : select di toolbar/filter (width mengikuti konten).
 * - `fieldTextareaCls`: textarea form.
 */
export const fieldInputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
export const fieldSelectCls =
  "h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm text-neutral-700 outline-none focus:border-shopee";
export const fieldTextareaCls =
  "min-h-20 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
export const fieldLabelCls = "mb-1 block text-xs font-medium text-neutral-600";
export const fieldHintCls = "mt-1 text-[11px] leading-relaxed text-neutral-400";

interface AdminFieldProps {
  label: ReactNode;
  htmlFor?: string;
  /** Teks bantuan kecil di bawah field. */
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

/** Label + children (input/select/textarea) + hint — pembungkus field seragam. */
export function AdminField({ label, htmlFor, hint, required, className, children }: AdminFieldProps) {
  return (
    <div className={cn("min-w-0", className)}>
      <label className={fieldLabelCls} htmlFor={htmlFor}>
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
      {hint ? <p className={fieldHintCls}>{hint}</p> : null}
    </div>
  );
}
