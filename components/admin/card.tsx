import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Kartu section standar panel admin — satu sumber untuk pola
 * `rounded-xl border border-neutral-200/80 bg-white` yang selama ini
 * ditulis ulang di tiap halaman.
 *
 * - Tanpa `header`: section polos (padding default `p-4 sm:p-5`).
 * - Dengan `header`: kartu ber-header (judul/deskripsi/aksi) + pemisah
 *   garis — pola "Pesanan Terbaru" / riwayat impor / ulasan.
 * - `padded={false}`: children mengatur padding sendiri (list divide-y, dll).
 */
export interface AdminCardHeader {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

interface Props {
  header?: AdminCardHeader;
  padded?: boolean;
  bodyClassName?: string;
  className?: string;
  children: ReactNode;
}

export function AdminCard({ header, padded = true, bodyClassName, className, children }: Props) {
  if (!header) {
    return (
      <section className={cn("rounded-xl border border-neutral-200/80 bg-white", padded && "p-4 sm:p-5", className)}>
        {children}
      </section>
    );
  }
  return (
    <section className={cn("overflow-hidden rounded-xl border border-neutral-200/80 bg-white", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-neutral-900">{header.title}</h2>
          {header.description ? <p className="text-xs text-neutral-400">{header.description}</p> : null}
        </div>
        {header.actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{header.actions}</div>
        ) : null}
      </div>
      <div className={cn(padded && "p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}
