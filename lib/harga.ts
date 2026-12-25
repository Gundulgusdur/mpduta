import type { PrismaClient } from "@prisma/client";

/**
 * Aturan harga dasar contoh untuk produk hasil impor ERP (harga masih 0).
 * Dipakai bersama oleh:
 *  - scripts/apply-harga.ts (CSV / lokal / Neon)
 *  - /api/admin/isi-harga   (sekali klik dari panel produksi)
 * Harga asli ERP tetap bisa menimpa lewat CSV atau halaman edit produk.
 */

export function ozOf(name: string): number | null {
  const oz = name.match(/(\d{1,3})\s*OZ/i);
  if (oz) return Number(oz[1]);
  const ml = name.match(/(\d{2,3})\s*ML/i);
  if (ml) return Number(ml[1]) / 28.4;
  return null;
}

export function round50(n: number): number {
  return Math.round(n / 50) * 50;
}

/** Harga dasar contoh per kategori + ukuran (oz/ml) pada nama produk. */
export function suggestPrice(category: string | null, name: string): number {
  const up = name.toUpperCase();
  const oz = ozOf(name) ?? 12;
  const frosted = /FROSTED/.test(up) ? 150 : 0;
  const oval = /OVAL/.test(up) ? 100 : 0;

  switch (category) {
    case "GO CUP": {
      const base =
        oz <= 12 ? 1150 : oz <= 14 ? 1300 : oz <= 16 ? 1450 : oz <= 18 ? 1650 : oz <= 20 ? 1850 : 2050;
      return round50(base + frosted + oval);
    }
    case "CUP INJECT": {
      const base = oz <= 12 ? 1250 : oz <= 14 ? 1400 : 1550;
      return round50(base + frosted + oval);
    }
    case "CUP PET": {
      const base = oz <= 8 ? 950 : oz <= 12 ? 1150 : oz <= 14 ? 1300 : 1450;
      return round50(base + (/PRINTING|NALA|ICED/.test(up) ? 150 : 0) + oval);
    }
    case "STARINDO CUP": {
      const base =
        oz <= 12 ? 1100 : oz <= 14 ? 1250 : oz <= 16 ? 1400 : oz <= 18 ? 1600 : 2000;
      return round50(base + oval);
    }
    case "CUP":
      return round50(2100 + frosted + oval);
    case "PAPERCUP": {
      const base = oz <= 9 ? 1300 : oz <= 16 ? 1700 : 2100;
      return round50(base + (/\bDW\b/.test(up) ? 100 : 0));
    }
    case "LID CUP":
      return /SEALER/.test(up) ? 600 : 400;
    case "LID PET":
      return 400;
    case "LID INJECT":
      return 550;
    case "LID PAPERCUP":
      return 450;
    case "SEDOTAN":
      return /12\s*MM/.test(up) ? 200 : 150;
    case "PLASTIK BERAS":
      return 3500;
    default:
      return 1000;
  }
}

const STOCK_DEFAULT = 300;

/**
 * Isi harga & stok contoh untuk produk yang belum berharga (basePrice <= 0).
 * Idempotent: produk yang sudah punya harga dilewati. Mengaktifkan produk
 * setelah berharga + menambahkan tier grosir contoh (100 → 90%, 500 → 80%).
 */
export async function applyHargaRules(
  prisma: PrismaClient,
  opts: { stockDefault?: number; onlyInactive?: boolean } = {},
): Promise<{ scanned: number; updated: number; skipped: number }> {
  const stockDefault = opts.stockDefault ?? STOCK_DEFAULT;
  const products = await prisma.product.findMany({
    where: {
      basePrice: { lte: 0 },
      ...(opts.onlyInactive ? { isActive: false } : {}),
    },
    include: { category: { select: { name: true } } },
  });

  let updated = 0;
  for (const p of products) {
    const price = suggestPrice(p.category?.name ?? null, p.name);
    await prisma.product.update({
      where: { id: p.id },
      data: {
        basePrice: price,
        stock: p.stock > 0 ? p.stock : stockDefault,
        isActive: true,
      },
    });
    const existingTiers = await prisma.priceTier.count({
      where: { productId: p.id, variantId: null },
    });
    if (existingTiers === 0) {
      await prisma.priceTier.createMany({
        data: [
          { productId: p.id, variantId: null, minQty: 100, pricePerUnit: round50(price * 0.9) },
          { productId: p.id, variantId: null, minQty: 500, pricePerUnit: round50(price * 0.8) },
        ],
      });
    }
    updated += 1;
  }

  return { scanned: products.length, updated, skipped: 0 };
}
