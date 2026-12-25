"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Bottom navigation khusus mobile — pola aplikasi modern.
 * Desktop tetap memakai nav strip di header (md:hidden di sini).
 * Ikon SVG inline mengikuti gaya kode proyek (tanpa library ikon).
 */

interface NavItem {
  href: string;
  hash: string;
  label: string;
  icon: React.ReactNode;
}

const ITEMS: NavItem[] = [
  {
    href: "/",
    hash: "",
    label: "Beranda",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[22px] w-[22px]" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 9.5V21h5v-6h4v6h5V9.5" />
      </svg>
    ),
  },
  {
    href: "/",
    hash: "#produk",
    label: "Produk",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[22px] w-[22px]" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.4v7.2a1.8 1.8 0 0 1-.94 1.58l-7.2 3.9a1.8 1.8 0 0 1-1.72 0l-7.2-3.9A1.8 1.8 0 0 1 3 15.6V8.4a1.8 1.8 0 0 1 .94-1.58l7.2-3.9a1.8 1.8 0 0 1 1.72 0l7.2 3.9A1.8 1.8 0 0 1 21 8.4Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m3.3 7.5 8.7 4.75L20.7 7.5M12 21v-8.75" />
      </svg>
    ),
  },
  {
    href: "/",
    hash: "#kategori",
    label: "Kategori",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[22px] w-[22px]" aria-hidden>
        <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
        <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
        <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
        <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
      </svg>
    ),
  },
  {
    href: "/pesanan",
    hash: "",
    label: "Pesanan",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[22px] w-[22px]" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 7h14l2.2 8.5a2 2 0 0 1-1.94 2.5H7.24a2 2 0 0 1-1.96-1.6L3.5 7Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 7 5 3.5h13M9 21h8" />
      </svg>
    ),
  },
];

export function BottomNav() {
  const pathname = usePathname();
  const [hash, setHash] = useState("");

  // Ikuti perubahan anchor (#produk, #kategori) agar item aktif akurat.
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  function isActive(item: NavItem): boolean {
    if (item.href === "/pesanan") {
      return pathname.startsWith("/pesanan");
    }
    if (item.hash === "#produk") {
      return pathname.startsWith("/produk") || (pathname === "/" && hash === "#produk");
    }
    if (item.hash === "#kategori") {
      return pathname === "/" && hash === "#kategori";
    }
    return pathname === "/" && hash === "";
  }

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 pb-[env(safe-area-inset-bottom)]">
        {ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.label}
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
                  active ? "bg-shopee opacity-100" : "opacity-0",
                )}
              />
              {item.icon}
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
