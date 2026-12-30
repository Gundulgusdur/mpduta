import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Daftar peringkat/bar progres horizontal — pola "label + nilai + bar"
 * yang dipakai halaman laporan (Produk Terlaris, Sebaran Status Pesanan)
 * agar markup inline tidak ditulis ulang.
 */
export interface ProgressItem {
  key: string;
  label: ReactNode;
  value: ReactNode;
  /** Rasio 0..1 terhadap nilai maksimum (guard NaN/internal). */
  ratio: number;
  /** Teks kecil di kanan bar (mis. "10 pcs"). */
  footnote?: ReactNode;
}

interface Props {
  items: ProgressItem[];
  barClassName?: string;
  className?: string;
}

export function AdminProgressList({ items, barClassName = "bg-shopee", className }: Props) {
  return (
    <ul className={cn("space-y-2.5", className)}>
      {items.map((it) => {
        const pct = Number.isFinite(it.ratio) ? Math.max(3, it.ratio * 100) : 3;
        return (
          <li key={it.key} className="text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <span className="line-clamp-1 text-neutral-700">{it.label}</span>
              <span className="shrink-0 font-semibold text-neutral-900">{it.value}</span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
                <span
                  className={cn("block h-full rounded-full", barClassName)}
                  style={{ width: `${pct}%` }}
                />
              </span>
              {it.footnote ? (
                <span className="w-16 shrink-0 text-right text-[11px] text-neutral-400">
                  {it.footnote}
                </span>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
