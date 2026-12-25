import Link from "next/link";
import type { ReactNode } from "react";
import { AdminIcon } from "./icons";

interface Props {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}

/** Judul halaman admin + deskripsi singkat + area aksi di kanan. */
export function AdminPageHeader({ title, description, actions, back }: Props) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {back ? (
          <Link
            href={back.href}
            className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-neutral-500 transition-colors hover:text-shopee"
          >
            <AdminIcon name="chevron-left" className="h-3.5 w-3.5" />
            {back.label}
          </Link>
        ) : null}
        <h1 className="text-lg font-bold tracking-tight text-neutral-900 sm:text-xl">{title}</h1>
        {description ? (
          <div className="mt-0.5 text-xs text-neutral-500 sm:text-sm">{description}</div>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
