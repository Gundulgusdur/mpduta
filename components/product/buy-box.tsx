"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatIDR, waLink } from "@/lib/format";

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
}

export function BuyBox(data: BuyBoxData) {
  const firstInStock = data.variants.find((v) => v.stock > 0) ?? data.variants[0];
  const [variantId, setVariantId] = useState<string | null>(firstInStock?.id ?? null);
  const [qty, setQty] = useState(12);

  const variant = data.variants.find((v) => v.id === variantId) ?? null;

  const sortedTiers = useMemo(() => {
    const source = variantId ? (data.variantTiers[variantId] ?? data.tiers) : data.tiers;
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

  const maxStock = variant ? variant.stock : undefined;
  const overStock = maxStock !== undefined && qty > maxStock;

  const checkoutHref = `/checkout?p=${data.slug}${variantId ? `&v=${variantId}` : ""}&qty=${qty}`;
  const waMessage = `Halo, saya tertarik dengan *${data.name}*${
    variant ? ` — varian *${variant.name}*` : ""
  }. Jumlah: ${qty} ${data.unitLabel}. Apakah bisa dibantu?`;
  const waHref = waLink(data.whatsapp, waMessage);

  const quickQtys = sortedTiers.map((t) => t.minQty);

  return (
    <div className="space-y-4">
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
                  "rounded-md border px-3 py-1.5 text-sm transition-colors",
                  v.id === variantId
                    ? "border-teal-700 bg-teal-50 font-medium text-teal-800"
                    : "border-neutral-300 bg-white text-neutral-700 hover:border-teal-400",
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

      {/* Kuantitas + tier */}
      <div>
        <p className="mb-2 text-sm font-medium text-neutral-700">
          Jumlah ({data.unitLabel}) — harga per pcs menurun sesuai kuantitas
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border border-neutral-300">
            <Button variant="ghost" size="sm" className="rounded-r-none" onClick={() => setQty((q) => Math.max(1, q - 1))}>
              −
            </Button>
            <input
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))}
              className="h-8 w-16 border-x border-neutral-300 text-center text-sm outline-none"
              inputMode="numeric"
            />
            <Button variant="ghost" size="sm" className="rounded-l-none" onClick={() => setQty((q) => q + 1)}>
              +
            </Button>
          </div>
          {quickQtys.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQty(q)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs",
                qty === q
                  ? "border-teal-700 bg-teal-50 font-medium text-teal-800"
                  : "border-neutral-300 text-neutral-600 hover:border-teal-400",
              )}
            >
              {q}
            </button>
          ))}
        </div>
        {overStock && (
          <p className="mt-1 text-xs text-amber-700">
            Stok saat ini {maxStock} {data.unitLabel} — lebihnya akan dikonfirmasi via WhatsApp.
          </p>
        )}
      </div>

      {/* Tabel tier */}
      {sortedTiers.length > 0 && (
        <div className="overflow-hidden rounded-md border border-neutral-200">
          <table className="w-full text-sm">
            <tbody>
              {sortedTiers.map((t, i) => (
                <tr
                  key={t.minQty}
                  className={cn(
                    "border-b border-neutral-100 last:border-0",
                    activeTier?.minQty === t.minQty && "bg-teal-50 font-medium text-teal-900",
                  )}
                >
                  <td className="px-3 py-1.5">
                    {i === sortedTiers.length - 1 ? `≥ ${t.minQty}` : `= ${t.minQty}`} {data.unitLabel}
                  </td>
                  <td className="px-3 py-1.5 text-right">{formatIDR(t.pricePerUnit)}/{data.unitLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Harga aktif */}
      <div className="rounded-lg bg-neutral-50 p-3">
        <p className="text-sm text-neutral-500">
          Harga aktif: <span className="font-semibold text-neutral-900">{formatIDR(unitPrice)}/{data.unitLabel}</span>
          {activeTier && <span className="ml-1 text-xs text-teal-700">(tier {activeTier.minQty}+)</span>}
        </p>
        <p className="mt-1 text-2xl font-bold text-teal-800">{formatIDR(total)}</p>
        {data.isPreOrder && data.leadTimeDays && (
          <p className="mt-1 text-xs text-amber-700">
            <Badge variant="warning">Pre-Order</Badge>{" "}
            estimasi produksi ±{data.leadTimeDays} hari setelah desain disepakati
          </p>
        )}
      </div>

      {/* Aksi utama */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link href={checkoutHref} className={cn(buttonVariants({ variant: "coral", size: "lg" }))}>
          Beli Sekarang
        </Link>
        <a href={waHref} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
          💬 Chat WhatsApp
        </a>
      </div>
      <p className="text-xs text-neutral-400">
        Desain/logo disepakati via WhatsApp setelah pesanan masuk. Garansi retur bila rusak/kurang/salah kirim.
      </p>
    </div>
  );
}
