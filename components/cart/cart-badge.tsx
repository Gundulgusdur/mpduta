"use client";

import Link from "next/link";
import { useMemo } from "react";
import { cartCount, parseCart, useCartRaw } from "@/lib/cart";

export function CartBadge() {
  const raw = useCartRaw();
  const count = useMemo(() => cartCount(parseCart(raw)), [raw]);

  return (
    <Link
      href="/keranjang"
      aria-label={`Keranjang belanja${count > 0 ? `, ${count} barang` : ""}`}
      className="relative flex h-10 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-sm font-medium text-neutral-800 transition-colors hover:border-neutral-300 hover:text-neutral-950"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.5 3h2.2l2.1 11.2a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.46-1.16L20.5 7.2H6"
        />
        <circle cx="9" cy="19.5" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="17" cy="19.5" r="1.4" fill="currentColor" stroke="none" />
      </svg>
      <span className="hidden sm:inline">Keranjang</span>
      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-shopee px-1 text-[11px] font-bold leading-none text-white shadow-sm">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
