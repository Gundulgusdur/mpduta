import { cn } from "@/lib/utils";

/**
 * Grafik bar sederhana (dashboard & laporan) — diekstrak dari markup inline
 * "Penjualan 14 Hari Terakhir" agar dashboard dan laporan memakai komponen
 * yang sama.
 */
export interface BarPoint {
  label: string;
  total: number;
  /** Kunci React stabil (opsional — default: label). */
  id?: string;
  /** Tooltip kustom (opsional — default: `${label}: ${formatValue(total)}`). */
  title?: string;
}

interface Props {
  series: BarPoint[];
  formatValue: (n: number) => string;
  emptyText?: string;
  className?: string;
}

export function AdminBarChart({ series, formatValue, emptyText = "Belum ada data.", className }: Props) {
  if (series.length === 0) {
    return <p className={cn("py-10 text-center text-sm text-neutral-400", className)}>{emptyText}</p>;
  }
  const max = Math.max(1, ...series.map((d) => d.total));
  return (
    <div className={cn("flex items-end gap-1.5 sm:gap-2", className)}>
      {series.map((d) => {
        const pct = (d.total / max) * 100;
        return (
          <div
            key={d.id ?? d.label}
            title={d.title ?? `${d.label}: ${formatValue(d.total)}`}
            className="group flex h-40 flex-1 flex-col items-center justify-end gap-1.5"
          >
            <div className="flex h-full w-full items-end justify-center">
              <span
                className={cn(
                  "w-full max-w-9 rounded-t-md transition-colors",
                  d.total > 0 ? "bg-shopee group-hover:bg-shopee-dark" : "bg-neutral-100",
                )}
                style={{ height: d.total > 0 ? `${Math.max(4, pct)}%` : "3px" }}
              />
            </div>
            <span className="text-[9px] font-medium text-neutral-400 sm:text-[10px]">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}
