import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Kit tabel list admin — shell + sel standar yang selama ini ditulis ulang
 * per halaman (produk/pesanan/pelanggan/voucher memakai pola sama dengan
 * variasi min-width berbeda).
 *
 * Pemakaian:
 *   <AdminTableShell>
 *     <AdminTable minWidth={900}>
 *       <AdminTableHead><AdminTh>Pesanan</AdminTh>…</AdminTableHead>
 *       <AdminTableBody>
 *         <AdminTr><AdminTd>…</AdminTd></AdminTr>
 *       </AdminTableBody>
 *     </AdminTable>
 *   </AdminTableShell>
 */

export function AdminTableShell({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border border-neutral-200/80 bg-white", className)}>
      {children}
    </div>
  );
}

export function AdminTable({
  minWidth,
  className,
  children,
}: {
  minWidth?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <table className={cn("w-full text-sm", className)} style={minWidth ? { minWidth } : undefined}>
      {children}
    </table>
  );
}

export function AdminTableHead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-neutral-100 text-left text-[11px] uppercase tracking-wide text-neutral-400">
      {children}
    </thead>
  );
}

export function AdminTableBody({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function AdminTh({
  align,
  className,
  children,
  ...props
}: Omit<ThHTMLAttributes<HTMLTableCellElement>, "align"> & { align?: "left" | "right" }) {
  return (
    <th
      className={cn("px-3 py-2.5 font-medium", align === "right" && "text-right", className)}
      {...props}
    >
      {children}
    </th>
  );
}

export function AdminTr({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <tr className={cn("border-b border-neutral-50 last:border-0 hover:bg-neutral-50/60", className)}>
      {children}
    </tr>
  );
}

export function AdminTd({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-3 py-2.5", className)} {...props} />;
}
