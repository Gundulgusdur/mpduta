import Link from "next/link";
import { cn } from "@/lib/utils";

export interface AdminTab {
  href: string;
  label: string;
  count?: number;
  active: boolean;
}

/** Tab filter berbasis link (server component). */
export function AdminTabs({ tabs, className }: { tabs: AdminTab[]; className?: string }) {
  return (
    <div className={cn("no-scrollbar -mx-1 flex items-center gap-1 overflow-x-auto px-1 py-0.5", className)}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
            t.active
              ? "bg-ink text-white"
              : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900",
          )}
        >
          {t.label}
          {typeof t.count === "number" ? (
            <span
              className={cn(
                "min-w-4 rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold leading-none",
                t.active ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-500",
              )}
            >
              {t.count}
            </span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
