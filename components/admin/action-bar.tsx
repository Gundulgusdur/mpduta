import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Bilah aksi menempel (sticky) untuk form panjang — berisi tombol simpan
 * dsb. Menempel di dasar viewport selama form digulir, lalu berhenti di
 * akhir form. Dipakai halaman form/pengaturan.
 */
interface Props {
  children: ReactNode;
  className?: string;
}

export function AdminActionBar({ children, className }: Props) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 -mx-4 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur lg:-mx-6 lg:px-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
