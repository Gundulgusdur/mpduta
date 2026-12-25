import Link from "next/link";
import { cn } from "@/lib/utils";
import { AdminIcon } from "./icons";

interface Props {
  page: number;
  totalPages: number;
  /** Bangun URL halaman (mempertahankan filter yang aktif). */
  buildHref: (page: number) => string;
  className?: string;
}

/** Navigasi halaman untuk tabel admin. */
export function AdminPagination({ page, totalPages, buildHref, className }: Props) {
  if (totalPages <= 1) return null;

  const pages: (number | "dots")[] = [];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  pages.push(1);
  if (start > 2) pages.push("dots");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push("dots");
  if (totalPages > 1) pages.push(totalPages);

  const linkCls =
    "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors";

  return (
    <nav
      aria-label="Halaman"
      className={cn("flex flex-wrap items-center justify-between gap-3", className)}
    >
      <p className="text-xs text-neutral-400">
        Halaman {page} dari {totalPages}
      </p>
      <div className="flex items-center gap-1">
        {page > 1 ? (
          <Link href={buildHref(page - 1)} aria-label="Halaman sebelumnya" className={cn(linkCls, "border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300")}>
            <AdminIcon name="chevron-left" className="h-4 w-4" />
          </Link>
        ) : (
          <span aria-hidden="true" className={cn(linkCls, "border border-neutral-100 bg-white text-neutral-300")}>
            <AdminIcon name="chevron-left" className="h-4 w-4" />
          </span>
        )}

        {pages.map((p, i) =>
          p === "dots" ? (
            <span key={`dots-${i}`} className="px-1 text-xs text-neutral-400">
              …
            </span>
          ) : (
            <Link
              key={p}
              href={buildHref(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                linkCls,
                p === page
                  ? "bg-ink text-white"
                  : "border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-900",
              )}
            >
              {p}
            </Link>
          ),
        )}

        {page < totalPages ? (
          <Link href={buildHref(page + 1)} aria-label="Halaman berikutnya" className={cn(linkCls, "border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300")}>
            <AdminIcon name="chevron-right" className="h-4 w-4" />
          </Link>
        ) : (
          <span aria-hidden="true" className={cn(linkCls, "border border-neutral-100 bg-white text-neutral-300")}>
            <AdminIcon name="chevron-right" className="h-4 w-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
