"use client";

import Link from "next/link";
import { useMemo } from "react";
import { formatIDR } from "@/lib/format";
import {
  cartCount,
  cartSubtotal,
  removeFromCart,
  unitPriceForQty,
  updateCartQty,
  useCartItems,
} from "@/lib/cart";

function itemKey(i: { slug: string; variantId: string | null }): string {
  return `${i.slug}::${i.variantId ?? ""}`;
}

export function CartClient() {
  const items = useCartItems();
  const totalQty = useMemo(() => cartCount(items), [items]);
  const subtotal = useMemo(() => cartSubtotal(items), [items]);

  return (
    <main className="mx-auto max-w-6xl px-3 py-3 sm:px-4 sm:py-4">
      {items.length === 0 ? (
        <div className="rounded-xl border border-neutral-200/60 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-shopee-soft text-4xl">
            🛒
          </div>
          <p className="mt-4 text-base font-semibold text-neutral-800">
            Keranjang masih kosong
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            Yuk pilih cup sablon atau packaging custom favoritmu.
          </p>
          <Link
            href="/#produk"
            className="mt-5 inline-flex h-10 items-center rounded-lg bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            Mulai Belanja
          </Link>
        </div>
      ) : (
        <>
          {/* Tabel keranjang (desktop) */}
          <div className="hidden overflow-hidden rounded-xl border border-neutral-200/60 bg-white md:block">
            <div className="grid grid-cols-[minmax(0,1fr)_130px_140px_140px_56px] items-center gap-2 border-b border-neutral-100 px-4 py-3 text-xs text-neutral-500">
              <span>Produk</span>
              <span className="text-center">Harga Satuan</span>
              <span className="text-center">Kuantitas</span>
              <span className="text-center">Total Harga</span>
              <span />
            </div>

            {items.map((item) => {
              const key = itemKey(item);
              const unit = unitPriceForQty(item, item.qty);
              const href = `/produk/${item.slug}`;
              return (
                <div
                  key={key}
                  className="grid grid-cols-[minmax(0,1fr)_130px_140px_140px_56px] items-center gap-2 border-b border-neutral-100 px-4 py-4 last:border-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Link
                      href={href}
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-neutral-50 text-[10px] text-neutral-400"
                    >
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        "Foto"
                      )}
                    </Link>
                    <div className="min-w-0">
                      <Link
                        href={href}
                        className="line-clamp-2 text-[13px] font-medium leading-snug text-neutral-800 hover:text-shopee"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-500">
                        {item.variantName ? `Varian: ${item.variantName}` : `Satuan: ${item.unitLabel}`}
                      </p>
                      {item.variantName ? (
                        <p className="text-[11px] text-neutral-400">Satuan: {item.unitLabel}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="text-center text-sm">
                    <p className="font-medium text-neutral-800">{formatIDR(unit)}</p>
                    {unit < item.unitPrice ? (
                      <p className="text-[11px] text-neutral-400 line-through">
                        {formatIDR(item.unitPrice)}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex justify-center">
                    <div className="flex h-8 items-center overflow-hidden rounded-xl border border-neutral-300">
                      <button
                        type="button"
                        aria-label="Kurangi jumlah"
                        onClick={() => updateCartQty(item.slug, item.variantId, Math.max(1, item.qty - 1))}
                        className="flex h-full w-7 items-center justify-center text-neutral-600 hover:bg-shopee-light hover:text-shopee"
                      >
                        −
                      </button>
                      <input
                        value={item.qty}
                        aria-label="Jumlah"
                        onChange={(e) =>
                          updateCartQty(
                            item.slug,
                            item.variantId,
                            Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1),
                          )
                        }
                        className="h-full w-10 border-x border-neutral-300 text-center text-sm outline-none focus:border-shopee"
                        inputMode="numeric"
                      />
                      <button
                        type="button"
                        aria-label="Tambah jumlah"
                        onClick={() => updateCartQty(item.slug, item.variantId, item.qty + 1)}
                        className="flex h-full w-7 items-center justify-center text-neutral-600 hover:bg-shopee-light hover:text-shopee"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="text-center text-sm font-semibold text-shopee">
                    {formatIDR(unit * item.qty)}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.slug, item.variantId)}
                    aria-label={`Hapus ${item.name}`}
                    title="Hapus"
                    className="flex h-8 w-8 items-center justify-center justify-self-center rounded-xl text-neutral-400 transition-colors hover:bg-shopee-light hover:text-shopee"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4.5h6V7m-8 0 1 13h8l1-13M10 11v5.5M14 11v5.5" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Kartu keranjang (mobile) */}
          <div className="space-y-2 md:hidden">
            {items.map((item) => {
              const key = itemKey(item);
              const unit = unitPriceForQty(item, item.qty);
              return (
                <div key={key} className="rounded-xl border border-neutral-200/70 bg-white p-3">
                  <div className="flex gap-2.5">
                    <Link
                      href={`/produk/${item.slug}`}
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-neutral-50 text-[10px] text-neutral-400"
                    >
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        "Foto"
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/produk/${item.slug}`}
                        className="line-clamp-2 text-[13px] font-medium leading-snug text-neutral-800"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {item.variantName ?? item.unitLabel}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-sm font-bold text-shopee">{formatIDR(unit)}</span>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.slug, item.variantId)}
                          className="text-xs text-neutral-400 hover:text-shopee"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between pl-6">
                    <div className="flex h-7 items-center overflow-hidden rounded-xl border border-neutral-300">
                      <button
                        type="button"
                        aria-label="Kurangi jumlah"
                        onClick={() => updateCartQty(item.slug, item.variantId, Math.max(1, item.qty - 1))}
                        className="flex h-full w-7 items-center justify-center text-neutral-600"
                      >
                        −
                      </button>
                      <span className="flex h-full w-9 items-center justify-center border-x border-neutral-300 text-sm">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        aria-label="Tambah jumlah"
                        onClick={() => updateCartQty(item.slug, item.variantId, item.qty + 1)}
                        className="flex h-full w-7 items-center justify-center text-neutral-600"
                      >
                        +
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-shopee">
                      {formatIDR(unit * item.qty)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200/60 bg-white px-4 py-3 text-sm">
            <span className="text-neutral-600">
              {items.length} produk di keranjang · {totalQty} barang
            </span>
            <Link href="/#produk" className="text-xs font-medium text-shopee hover:underline">
              + Tambah produk lain
            </Link>
          </div>

          {/* Footer bar checkout */}
          <div className="sticky bottom-0 z-20 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 bg-white/95 px-3 py-3 shadow-[0_-6px_18px_rgba(0,0,0,0.06)] backdrop-blur sm:px-4">
            <div className="text-right">
              <p className="text-xs text-neutral-500">
                Total ({totalQty} barang):{" "}
                <span className="text-lg font-bold text-ink">{formatIDR(subtotal)}</span>
              </p>
            </div>
            <Link
              href="/checkout"
              className="ml-auto inline-flex h-10 items-center rounded-lg bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              Checkout ({totalQty})
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
