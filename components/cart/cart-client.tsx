"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatIDR } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  removeFromCart,
  unitPriceForQty,
  updateCartQty,
  useCartItems,
  type CartItem,
} from "@/lib/cart";

function itemKey(i: Pick<CartItem, "slug" | "variantId">): string {
  return `${i.slug}::${i.variantId ?? ""}`;
}

export function CartClient() {
  const items = useCartItems();
  const [deselected, setDeselected] = useState<Record<string, boolean>>({});

  const selectedKeys = useMemo(
    () => items.filter((i) => !deselected[itemKey(i)]).map(itemKey),
    [items, deselected],
  );
  const selectedItems = useMemo(
    () => items.filter((i) => selectedKeys.includes(itemKey(i))),
    [items, selectedKeys],
  );
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const subtotal = selectedItems.reduce(
    (sum, i) => sum + unitPriceForQty(i, i.qty) * i.qty,
    0,
  );
  const totalQty = selectedItems.reduce((n, i) => n + i.qty, 0);

  function toggleItem(key: string) {
    setDeselected((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleAll() {
    if (allSelected) {
      const next: Record<string, boolean> = {};
      items.forEach((i) => (next[itemKey(i)] = true));
      setDeselected(next);
    } else {
      setDeselected({});
    }
  }

  const single = selectedItems.length === 1 ? selectedItems[0] : null;
  const checkoutHref = single
    ? `/checkout?p=${encodeURIComponent(single.slug)}${
        single.variantId ? `&v=${encodeURIComponent(single.variantId)}` : ""
      }&qty=${single.qty}`
    : null;

  return (
    <main className="mx-auto max-w-6xl px-3 py-3 sm:px-4 sm:py-4">
      {items.length === 0 ? (
        <div className="rounded-sm bg-white px-6 py-14 text-center">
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
            className="mt-5 inline-flex h-10 items-center rounded-sm bg-shopee px-6 text-sm font-semibold text-white transition-colors hover:bg-shopee-dark"
          >
            Mulai Belanja
          </Link>
        </div>
      ) : (
        <>
          {/* Tabel keranjang (desktop) */}
          <div className="hidden overflow-hidden rounded-sm bg-white md:block">
            <div className="grid grid-cols-[36px_minmax(0,1fr)_130px_140px_140px_56px] items-center gap-2 border-b border-neutral-100 px-4 py-3 text-xs text-neutral-500">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                aria-label="Pilih semua produk"
                className="h-4 w-4 accent-[#ee4d2d]"
              />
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
                  className={cn(
                    "grid grid-cols-[36px_minmax(0,1fr)_130px_140px_140px_56px] items-center gap-2 border-b border-neutral-100 px-4 py-4 last:border-0",
                    deselected[key] && "opacity-60",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={!deselected[key]}
                    onChange={() => toggleItem(key)}
                    aria-label={`Pilih ${item.name}`}
                    className="h-4 w-4 accent-[#ee4d2d]"
                  />

                  <div className="flex min-w-0 items-center gap-3">
                    <Link
                      href={href}
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-neutral-100 bg-neutral-50 text-[10px] text-neutral-400"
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
                    <div className="flex h-8 items-center overflow-hidden rounded-sm border border-neutral-300">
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
                    className="flex h-8 w-8 items-center justify-center justify-self-center rounded-sm text-neutral-400 transition-colors hover:bg-shopee-light hover:text-shopee"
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
                <div
                  key={key}
                  className={cn(
                    "rounded-sm bg-white p-3",
                    deselected[key] && "opacity-60",
                  )}
                >
                  <div className="flex gap-2.5">
                    <input
                      type="checkbox"
                      checked={!deselected[key]}
                      onChange={() => toggleItem(key)}
                      aria-label={`Pilih ${item.name}`}
                      className="mt-1 h-4 w-4 shrink-0 accent-[#ee4d2d]"
                    />
                    <Link
                      href={`/produk/${item.slug}`}
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-neutral-100 bg-neutral-50 text-[10px] text-neutral-400"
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
                    <div className="flex h-7 items-center overflow-hidden rounded-sm border border-neutral-300">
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

          {/* Rekomendasi tambah item (stub ringan) */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm bg-white px-4 py-3 text-sm">
            <span className="text-neutral-600">
              {items.length} produk di keranjang · {selectedItems.length} dipilih
            </span>
            <Link href="/#produk" className="text-xs font-medium text-shopee hover:underline">
              + Tambah produk lain
            </Link>
          </div>

          {/* Footer bar checkout ala Shopee */}
          <div className="sticky bottom-0 z-20 mt-3 flex flex-wrap items-center gap-3 rounded-sm border-t border-shopee/20 bg-white px-3 py-3 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] sm:px-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-600">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="h-4 w-4 accent-[#ee4d2d]"
              />
              Pilih Semua
            </label>

            <div className="ml-auto flex flex-wrap items-center gap-3">
              <div className="text-right">
                <p className="text-xs text-neutral-500">
                  Total ({totalQty} barang):{" "}
                  <span className="text-lg font-bold text-shopee">{formatIDR(subtotal)}</span>
                </p>
                {selectedItems.length > 1 ? (
                  <p className="text-[11px] text-neutral-400">
                    Checkout multi-item segera aktif — pilih satu produk dulu.
                  </p>
                ) : null}
              </div>
              {checkoutHref ? (
                <Link
                  href={checkoutHref}
                  className="inline-flex h-10 items-center rounded-sm bg-shopee px-6 text-sm font-semibold text-white transition-colors hover:bg-shopee-dark"
                >
                  Checkout ({totalQty})
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  title="Pilih satu produk untuk checkout"
                  className="inline-flex h-10 cursor-not-allowed items-center rounded-sm bg-shopee/40 px-6 text-sm font-semibold text-white"
                >
                  Checkout ({totalQty})
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
