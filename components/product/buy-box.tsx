"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatIDR, waLink } from "@/lib/format";
import { addToCart, type CartTier } from "@/lib/cart";

export interface BuyBoxVariant {
  id: string;
  sku: string;
  name: string;
  stock: number;
  priceOverride: number | null;
}

export interface BuyBoxTier {
  minQty: number;
  pricePerUnit: number;
}

export interface BuyBoxData {
  slug: string;
  name: string;
  basePrice: number;
  unitLabel: string;
  isPreOrder: boolean;
  leadTimeDays: number | null;
  variants: BuyBoxVariant[];
  tiers: BuyBoxTier[]; // tier level produk
  variantTiers: Record<string, BuyBoxTier[]>; // tier per varian
  whatsapp: string;
  imageUrl: string | null;
}

export function BuyBox(data: BuyBoxData) {
  const firstInStock = data.variants.find((v) => v.stock > 0) ?? data.variants[0];
  const [variantId, setVariantId] = useState<string | null>(firstInStock?.id ?? null);
  // Mulai dari qty tier terkecil supaya harga awal = harga grosir yang benar.
  const [qty, setQty] = useState(() => {
    const minQtys = [
      ...data.tiers.map((t) => t.minQty),
      ...Object.values(data.variantTiers).flatMap((ts) => ts.map((t) => t.minQty)),
    ];
    return minQtys.length > 0 ? Math.min(...minQtys) : 12;
  });
  const [added, setAdded] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const variant = data.variants.find((v) => v.id === variantId) ?? null;

  const sortedTiers = useMemo(() => {
    const own = variantId ? data.variantTiers[variantId] : undefined;
    const source = own && own.length > 0 ? own : data.tiers;
    return [...source].sort((a, b) => a.minQty - b.minQty);
  }, [data.tiers, data.variantTiers, variantId]);

  const activeTier = useMemo(
    () => [...sortedTiers].reverse().find((t) => qty >= t.minQty) ?? null,
    [sortedTiers, qty],
  );

  const unitPrice = activeTier
    ? activeTier.pricePerUnit
    : (variant?.priceOverride ?? data.basePrice);
  const total = unitPrice * qty;
  const discountPct =
    unitPrice < data.basePrice
      ? Math.round((1 - unitPrice / data.basePrice) * 100)
      : 0;

  const maxStock = variant ? variant.stock : undefined;
  const overStock = maxStock !== undefined && qty > maxStock;

  const router = useRouter();
  function handleBuyNow() {
    addToCart(
      {
        slug: data.slug,
        name: data.name,
        image: data.imageUrl,
        variantId,
        variantName: variant?.name ?? null,
        unitLabel: data.unitLabel,
        unitPrice: variant?.priceOverride ?? data.basePrice,
        tiers: sortedTiers as CartTier[],
      },
      qty,
    );
    router.push("/checkout");
  }
  const waMessage = `Halo, saya tertarik dengan *${data.name}*${
    variant ? ` - varian *${variant.name}*` : ""
  }. Jumlah: ${qty} ${data.unitLabel}. Apakah bisa dibantu?`;
  const waHref = waLink(data.whatsapp, waMessage);

  const quickQtys = sortedTiers.map((t) => t.minQty);

  function handleAddToCart() {
    addToCart(
      {
        slug: data.slug,
        name: data.name,
        image: data.imageUrl,
        variantId,
        variantName: variant?.name ?? null,
        unitLabel: data.unitLabel,
        unitPrice: variant?.priceOverride ?? data.basePrice,
        tiers: sortedTiers as CartTier[],
      },
      qty,
    );
    setAdded(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1600);
  }

  return (
    <div className="space-y-5">
      {/* Blok harga */}
      <div className="rounded-xl bg-shopee-soft px-4 py-3.5 ring-1 ring-shopee/10">
        <div className="flex flex-wrap items-end gap-x-2 gap-y-1">
          <span className="text-3xl font-bold leading-none tracking-tight text-neutral-900">
            {formatIDR(unitPrice)}
          </span>
          <span className="pb-0.5 text-sm text-neutral-500">/{data.unitLabel}</span>
          {discountPct > 0 ? (
            <>
              <span className="pb-0.5 text-sm text-neutral-400 line-through">
                {formatIDR(data.basePrice)}
              </span>
              <span className="mb-0.5 rounded-full bg-shopee px-2 py-0.5 text-[11px] font-bold leading-none text-white">
                -{discountPct}%
              </span>
            </>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          Total{" "}
          <span className="text-sm font-semibold text-shopee">{formatIDR(total)}</span> untuk{" "}
          {qty} {data.unitLabel}
          {activeTier ? ` · tier ${activeTier.minQty}+` : ""}
        </p>
        {sortedTiers.length > 0 && qty < sortedTiers[0].minQty ? (
          <p className="mt-1.5 text-xs text-amber-700">
            Harga grosir aktif mulai {sortedTiers[0].minQty} {data.unitLabel} ·{" "}
            {formatIDR(sortedTiers[0].pricePerUnit)}/{data.unitLabel}
          </p>
        ) : null}
      </div>

      {/* Pemilih varian */}
      {data.variants.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-neutral-700">Pilih Varian</p>
          <div className="flex flex-wrap gap-2">
            {data.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVariantId(v.id)}
                disabled={v.stock <= 0}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-sm transition-colors",
                  v.id === variantId
                    ? "border-shopee bg-shopee-light font-medium text-shopee"
                    : "border-neutral-200 bg-white text-neutral-700 hover:border-shopee hover:text-shopee",
                  v.stock <= 0 && "cursor-not-allowed opacity-40 line-through",
                )}
              >
                {v.name}
                {v.stock <= 0 ? " — habis" : v.stock < 50 ? ` — sisa ${v.stock}` : ""}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Jumlah */}
      <div>
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-neutral-700">Jumlah</p>
          {maxStock !== undefined ? (
            <span className="text-xs text-neutral-400">Stok {maxStock} {data.unitLabel}</span>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <div className="flex h-9 items-center overflow-hidden rounded-xl border border-neutral-300">
            <button
              type="button"
              aria-label="Kurangi jumlah"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="flex h-full w-9 items-center justify-center text-lg text-neutral-600 transition-colors hover:bg-shopee-light hover:text-shopee"
            >
              −
            </button>
            <input
              value={qty}
              aria-label="Jumlah"
              onChange={(e) =>
                setQty(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))
              }
              className="h-full w-14 border-x border-neutral-300 text-center text-sm outline-none focus:border-shopee"
              inputMode="numeric"
            />
            <button
              type="button"
              aria-label="Tambah jumlah"
              onClick={() => setQty((q) => q + 1)}
              className="flex h-full w-9 items-center justify-center text-lg text-neutral-600 transition-colors hover:bg-shopee-light hover:text-shopee"
            >
              +
            </button>
          </div>

          {quickQtys.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {quickQtys.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQty(q)}
                  className={cn(
                    "rounded-xl border px-2.5 py-1.5 text-xs transition-colors",
                    qty === q
                      ? "border-shopee bg-shopee-light font-semibold text-shopee"
                      : "border-neutral-200 bg-white text-neutral-500 hover:border-shopee hover:text-shopee",
                  )}
                >
                  {q}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {overStock ? (
          <p className="mt-1.5 text-xs text-amber-700">
            Stok saat ini {maxStock} {data.unitLabel} — lebihnya akan dikonfirmasi via WhatsApp.
          </p>
        ) : null}
      </div>

      {/* Tabel tier grosir */}
      {sortedTiers.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-neutral-200">
          <p className="flex items-center gap-1.5 border-b border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-700">
            🏷️ Harga Grosir
          </p>
          <table className="w-full text-sm">
            <tbody>
              {sortedTiers.map((t, i) => (
                <tr
                  key={t.minQty}
                  className={cn(
                    "border-b border-neutral-100 last:border-0",
                    activeTier?.minQty === t.minQty &&
                      "bg-shopee-light font-semibold text-shopee",
                  )}
                >
                  <td className="px-3 py-1.5">
                    {i === sortedTiers.length - 1 ? `≥ ${t.minQty}` : `= ${t.minQty}`}{" "}
                    {data.unitLabel}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {formatIDR(t.pricePerUnit)}/{data.unitLabel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Aksi utama */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={handleAddToCart}
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "flex-1",
            added && "border-success bg-success text-white hover:bg-success",
          )}
        >
          {added ? (
            <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
              Ditambahkan ke Keranjang
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 3h2.2l2.1 11.2a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.46-1.16L20.5 7.2H6" />
                <circle cx="9" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
                <circle cx="17" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
                <path strokeLinecap="round" d="M12.5 9.5v4M10.5 11.5h4" />
              </svg>
              Tambah ke Keranjang
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleBuyNow}
          className={cn(buttonVariants({ variant: "default", size: "lg" }), "flex-1")}
        >
          Beli Sekarang
        </button>
      </div>

      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white py-2.5 text-sm font-medium text-neutral-700 transition-colors hover:border-success hover:text-success"
      >
        💬 Chat WhatsApp — konsultasi desain &amp; logo
      </a>

      {/* Jaminan */}
      <ul className="grid gap-2 rounded-xl border border-neutral-100 bg-neutral-50 p-3 text-xs text-neutral-600 sm:grid-cols-3">
        <li className="flex items-center gap-1.5">🛡️ Garansi retur 3×24 jam</li>
        <li className="flex items-center gap-1.5">📝 Desain disepakati via WhatsApp</li>
        <li className="flex items-center gap-1.5">
          {data.isPreOrder && data.leadTimeDays
            ? `⏱️ Pre-Order ±${data.leadTimeDays} hari`
            : "⚡ Siap kirim"}
        </li>
      </ul>
    </div>
  );
}
