import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AdminIcon, type AdminIconName } from "./icons";

/**
 * Empty state seragam panel admin — pengganti pola "card p-8 text-center"
 * yang ditulis ulang di tiap halaman list.
 */
interface Props {
  title: ReactNode;
  description?: ReactNode;
  icon?: AdminIconName;
  /** Aksi opsional (tombol reset filter, "Tambah produk", dll). */
  action?: ReactNode;
  className?: string;
}

export function AdminEmptyState({ title, description, icon, action, className }: Props) {
  return (
    <div className={cn("rounded-xl border border-neutral-200/80 bg-white p-8 text-center", className)}>
      {icon ? (
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
          <AdminIcon name={icon} className="h-5 w-5" />
        </span>
      ) : null}
      <p className={cn("text-sm font-medium text-neutral-600", icon && "mt-3")}>{title}</p>
      {description ? (
        <p className="mt-1 text-xs leading-relaxed text-neutral-400">{description}</p>
      ) : null}
      {action ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>
      ) : null}
    </div>
  );
}
