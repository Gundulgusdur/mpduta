"use client";

import { useEffect, useRef, useState } from "react";
import { addToCart, type CartItem } from "@/lib/cart";
import { cn } from "@/lib/utils";

interface Props {
  item: Omit<CartItem, "qty">;
  className?: string;
}

/** Tombol ikon tambah ke keranjang (dipakai di kartu produk). */
export function AddToCartButton({ item, className }: Props) {
  const [added, setAdded] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  function handleClick() {
    addToCart(item, 1);
    setAdded(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1400);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={added ? `${item.name} ditambahkan ke keranjang` : `Tambah ${item.name} ke keranjang`}
      title={added ? "Ditambahkan ✓" : "Tambah ke keranjang"}
      className={cn(
        "inline-flex items-center justify-center transition-colors",
        added ? "bg-success text-white" : "bg-white text-shopee hover:bg-shopee hover:text-white",
        className,
      )}
    >
      {added ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" className="h-4 w-4" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 3h2.2l2.1 11.2a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.46-1.16L20.5 7.2H6" />
          <circle cx="9" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="17" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
          <path strokeLinecap="round" d="M12.5 9.5v4M10.5 11.5h4" />
        </svg>
      )}
    </button>
  );
}
