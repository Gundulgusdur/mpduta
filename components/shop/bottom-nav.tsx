"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { NAV_ICONS, NAV_ICON_FALLBACK } from "@/components/shop/nav-icons";
import { DEFAULT_BOTTOM_NAV, type BottomNavItem } from "@/lib/nav";

/**
 * Bottom navigation khusus mobile — pola aplikasi modern.
 * Desktop tetap memakai nav strip di header (md:hidden di sini).
 * Item (label, href, anchor, ikon) diatur di /admin/tampilan.
 */

interface Props {
  items?: BottomNavItem[];
}

export function BottomNav({ items = DEFAULT_BOTTOM_NAV }: Props) {
  const pathname = usePathname();
  const [hash, setHash] = useState("");

  // Ikuti perubahan anchor (#produk, #kategori) agar item aktif akurat.
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  function isActive(item: BottomNavItem): boolean {
    const href = item.href || "/";
    const anchor = item.hash || "";
    const onTarget = pathname === href || (href !== "/" && pathname.startsWith(href));
    if (anchor) return onTarget && hash === anchor;
    return onTarget;
  }

  if (items.length === 0) return null;

  const cols =
    items.length <= 2 ? "grid-cols-2" : items.length === 3 ? "grid-cols-3" : "grid-cols-4";

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur md:hidden"
    >
      <div className={cn("mx-auto grid max-w-md pb-[env(safe-area-inset-bottom)]", cols)}>
        {items.map((item, i) => {
          const active = isActive(item);
          return (
            <Link
              key={`${item.label}-${i}`}
              href={item.href ? `${item.href}${item.hash}` : item.hash || "/"}
              onClick={() => setHash(item.hash)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[10.5px] font-medium transition-colors",
                active ? "text-shopee" : "text-neutral-500 hover:text-neutral-800",
              )}
            >
              <span
                className={cn(
                  "absolute inset-x-4 top-0 h-0.5 rounded-full transition-opacity",
                  active ? "bg-shopee opacity-100" : "bg-shopee opacity-0",
                )}
              />
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-[22px] w-[22px]"
                aria-hidden="true"
              >
                {NAV_ICONS[item.icon] ?? NAV_ICONS[NAV_ICON_FALLBACK]}
              </svg>
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
