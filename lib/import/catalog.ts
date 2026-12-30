import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeImageUrl, slugify } from "@/lib/format";

/** Isi file impor: teks (CSV) atau biner (XLSX/XLS). */
export type RowSource = string | Uint8Array;

// ─── Util ───────────────────────────────────────────────────────────────────

const truthy = (v?: string) =>
  ["1", "true", "ya", "yes", "y"].includes((v ?? "").trim().toLowerCase());

const num = (v?: string): number | undefined => {
  const s = (v ?? "").toString().trim().replace(/[^\d.-]/g, "");
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};

export interface ImportRowError {
  line?: number;
  sku?: string;
  message: string;
}

export interface ImportSummary {
  importId: string;
  filename: string;
  rowCount: number;
  created: number;
  updated: number;
  errors: ImportRowError[];
}

type Row = Record<string, string>;

/** Dispach berdasarkan nama file (.xlsx/.xls → SheetJS; selain itu → Papa CSV). */
function readRows(source: RowSource, filename: string): { rows: Row[]; errors: ImportRowError[] } {
  if (/\.(xlsx|xls)$/i.test(filename) || typeof source !== "string") {
    return readRowsXlsx(source);
  }
  return readRowsCsv(source);
}

function readRowsCsv(csv: string): { rows: Row[]; errors: ImportRowError[] } {
  const parsed = Papa.parse<Row>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.replace(/^\uFEFF/, "").trim().toLowerCase(),
  });
  const errors: ImportRowError[] = [];
  // Laporkan baris dengan jumlah kolom tidak sesuai header (mis. koma berlebih).
  for (const e of parsed.errors) {
    if (e.code === "TooFewFields" || e.code === "TooManyFields") {
      errors.push({
        line: typeof e.row === "number" ? e.row + 2 : undefined,
        message: `jumlah kolom tidak sesuai header (${e.code}) — periksa koma berlebih/kurang`,
      });
    }
  }
  const rows = parsed.data.map((raw) => {
    const row: Row = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k.startsWith("__")) continue; // abaikan __parsed_extra
      row[k.trim().toLowerCase()] = typeof v === "string" ? v.trim() : "";
    }
    return row;
  });
  return { rows, errors };
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

/** Baca sheet pertama workbook XLSX — header baris pertama, hasil Row[] identik dengan CSV. */
function readRowsXlsx(source: RowSource): { rows: Row[]; errors: ImportRowError[] } {
  const bytes = typeof source === "string" ? new TextEncoder().encode(source) : source;
  let matrix: unknown[][];
  try {
    const wb = XLSX.read(bytes, { type: "array" });
    const sheetName = wb.SheetNames[0];
    const ws = sheetName ? wb.Sheets[sheetName] : undefined;
    if (!ws) return { rows: [], errors: [{ message: "sheet pertama tidak ditemukan / kosong" }] };
    matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    });
  } catch (err) {
    return {
      rows: [],
      errors: [{ message: `gagal membaca file Excel — ${err instanceof Error ? err.message : "format tidak dikenal"}` }],
    };
  }

  const [headerRow, ...dataRows] = matrix;
  const headers = (headerRow ?? []).map((h) =>
    String(h ?? "")
      .replace(/^\uFEFF/, "")
      .trim()
      .toLowerCase(),
  );
  if (headers.every((h) => !h)) {
    return { rows: [], errors: [{ message: "baris header kosong — periksa file Excel" }] };
  }

  const rows: Row[] = [];
  for (const r of dataRows) {
    if (!r || r.every((c) => cellText(c) === "")) continue; // baris kosong
    const row: Row = {};
    headers.forEach((h, idx) => {
      if (h) row[h] = cellText(r[idx]);
    });
    rows.push(row);
  }
  return { rows, errors: [] };
}

async function uniqueSlug(base: string): Promise<string> {
  const slug = slugify(base) || "produk";
  let candidate = slug;
  let i = 2;
  // hindari tabrakan slug antar produk
  while (await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${slug}-${i++}`;
  }
  return candidate;
}

// ─── Impor Katalog (produk / varian / tier / stok) ──────────────────────────

/**
 * Format CSV katalog (satu baris = satu varian ATAU produk tanpa varian):
 * sku, external_ref, name, category, description, base_price, unit_label,
 * is_pre_order, lead_time_days, stock, variant_sku, variant_name,
 * variant_stock, tier_price_override, tier_min_qty, tier_price_per_unit,
 * image_url, is_active
 *
 * Produk dikelompokkan berdasarkan kolom `sku`; baris dengan `variant_sku`
 * mengisi varian + tier harga. Stok produk = jumlah stok varian (rollup).
 * Kolom `is_active` opsional (`ya`/`tidak`): kosong = tidak mengubah status
 * (produk baru default aktif); `tidak` menyembunyikan produk dari storefront.
 */
export async function importCatalog(
  source: RowSource,
  filename = "katalog.csv",
): Promise<ImportSummary> {
  const { rows, errors } = readRows(source, filename);
  const groups = new Map<string, { rows: Row[]; firstLine: number }>();

  rows.forEach((row, i) => {
    if (!row.sku) {
      errors.push({ line: i + 2, message: "kolom `sku` kosong" });
      return;
    }
    const g = groups.get(row.sku);
    if (g) g.rows.push(row);
    else groups.set(row.sku, { rows: [row], firstLine: i + 2 });
  });

  let created = 0;
  let updated = 0;

  for (const [sku, group] of groups) {
    try {
      const first = group.rows[0];
      if (!first.name || num(first.base_price) === undefined) {
        errors.push({ line: group.firstLine, sku, message: "`name` dan `base_price` wajib diisi" });
        continue;
      }

      // kategori
      let categoryId: string | undefined;
      if (first.category) {
        const catSlug = slugify(first.category);
        const category = await prisma.category.upsert({
          where: { slug: catSlug },
          create: { name: first.category, slug: catSlug },
          update: { name: first.category },
        });
        categoryId = category.id;
      }

      const existing = await prisma.product.findUnique({ where: { sku } });
      // Kolom `is_active` opsional — kosong berarti tidak mengubah status produk.
      const isActiveFromCsv =
        first.is_active !== undefined && first.is_active !== "" ? truthy(first.is_active) : undefined;
      const product = existing
        ? await prisma.product.update({
            where: { id: existing.id },
            data: {
              externalRef: first.external_ref || existing.externalRef,
              name: first.name,
              description: first.description || null,
              categoryId,
              basePrice: num(first.base_price)!,
              unitLabel: first.unit_label || "pcs",
              isPreOrder: truthy(first.is_pre_order),
              leadTimeDays: num(first.lead_time_days) ?? null,
              ...(isActiveFromCsv !== undefined ? { isActive: isActiveFromCsv } : {}),
            },
          })
        : await prisma.product.create({
            data: {
              sku,
              externalRef: first.external_ref || null,
              name: first.name,
              slug: await uniqueSlug(first.name),
              description: first.description || null,
              categoryId,
              basePrice: num(first.base_price)!,
              unitLabel: first.unit_label || "pcs",
              isPreOrder: truthy(first.is_pre_order),
              leadTimeDays: num(first.lead_time_days) ?? null,
              isActive: isActiveFromCsv ?? true,
            },
          });

      if (existing) updated++;
      else created++;

      // varian, tier harga, gambar
      let hasVariants = false;
      const images: { productId: string; variantId?: string; url: string }[] = [];

      for (const row of group.rows) {
        if (row.variant_sku) {
          hasVariants = true;
          // Baris lanjutan (tier harga) biasanya mengosongkan variant_stock —
          // jangan timpa stok varian yang sudah diisi di baris lain.
          const vStock = num(row.variant_stock);
          const variant = await prisma.productVariant.upsert({
            where: { sku: row.variant_sku },
            create: {
              sku: row.variant_sku,
              externalRef: row.external_ref || null,
              productId: product.id,
              name: row.variant_name || row.variant_sku,
              stock: vStock ?? 0,
              priceOverride: num(row.variant_price_override) ?? null,
            },
            update: {
              productId: product.id,
              name: row.variant_name || row.variant_sku,
              ...(vStock !== undefined ? { stock: vStock } : {}),
              ...(row.variant_price_override !== ""
                ? { priceOverride: num(row.variant_price_override) ?? null }
                : {}),
              ...(row.external_ref ? { externalRef: row.external_ref } : {}),
            },
          });
          if (row.image_url) {
            images.push({
              productId: product.id,
              variantId: variant.id,
              url: normalizeImageUrl(row.image_url),
            });
          }
        } else {
          // baris level produk tanpa varian
          if (row.image_url) {
            images.push({ productId: product.id, url: normalizeImageUrl(row.image_url) });
          }
        }

        // tier harga (level produk atau varian)
        const minQty = num(row.tier_min_qty);
        const pricePerUnit = num(row.tier_price_per_unit);
        if (minQty !== undefined && pricePerUnit !== undefined) {
          const variantId = row.variant_sku
            ? (
                await prisma.productVariant.findUnique({
                  where: { sku: row.variant_sku },
                  select: { id: true },
                })
              )?.id
            : undefined;
          const found = await prisma.priceTier.findFirst({
            where: { productId: product.id, variantId: variantId ?? null, minQty },
          });
          if (found) {
            await prisma.priceTier.update({ where: { id: found.id }, data: { pricePerUnit } });
          } else {
            await prisma.priceTier.create({
              data: { productId: product.id, variantId: variantId ?? null, minQty, pricePerUnit },
            });
          }
        }
      }

      // rollup stok produk = total stok seluruh varian (atau stok produk jika tanpa varian)
      let productStock = num(first.stock) ?? 0;
      if (hasVariants) {
        const agg = await prisma.productVariant.aggregate({
          where: { productId: product.id },
          _sum: { stock: true },
        });
        productStock = agg._sum.stock ?? 0;
      }
      await prisma.product.update({
        where: { id: product.id },
        data: { stock: productStock },
      });

      // ganti gambar produk dengan yang ada di file impor (idempotent per impor)
      if (images.length > 0) {
        await prisma.productImage.deleteMany({ where: { productId: product.id } });
        await prisma.productImage.createMany({
          data: images.map((img, i) => ({ ...img, position: i })),
        });
      }
    } catch (err) {
      errors.push({
        line: group.firstLine,
        sku,
        message: err instanceof Error ? err.message : "error tidak dikenal",
      });
    }
  }

  const stockImport = await prisma.stockImport.create({
    data: {
      filename,
      rowCount: rows.length,
      createdCount: created,
      updatedCount: updated,
      errorCount: errors.length,
      errors: (errors.length ? errors : undefined) as unknown as
        | Prisma.InputJsonValue
        | undefined,
    },
  });

  return {
    importId: stockImport.id,
    filename,
    rowCount: rows.length,
    created,
    updated,
    errors,
  };
}

// ─── Impor Bundling ─────────────────────────────────────────────────────────

/**
 * Format CSV bundling (satu baris = satu item dalam paket):
 * bundle_sku, name, description, price, item_sku, item_variant_sku, item_qty
 */
export async function importBundles(
  source: RowSource,
  filename = "bundles.csv",
): Promise<{ created: number; updated: number; errors: ImportRowError[] }> {
  const { rows, errors } = readRows(source, filename);
  const groups = new Map<string, Row[]>();
  rows.forEach((row, i) => {
    if (!row.bundle_sku) {
      errors.push({ line: i + 2, message: "kolom `bundle_sku` kosong" });
      return;
    }
    const g = groups.get(row.bundle_sku);
    if (g) g.push(row);
    else groups.set(row.bundle_sku, [row]);
  });

  let created = 0;
  let updated = 0;

  for (const [bundleSku, bundleRows] of groups) {
    try {
      const first = bundleRows[0];
      if (!first.name || num(first.price) === undefined) {
        errors.push({ message: `bundle ${bundleSku}: \`name\` dan \`price\` wajib diisi` });
        continue;
      }

      const items = bundleRows
        .filter((r) => r.item_sku)
        .map((r) => ({ sku: r.item_sku, variantSku: r.item_variant_sku, qty: num(r.item_qty) ?? 1 }));

      const existing = await prisma.bundle.findUnique({ where: { slug: slugify(bundleSku) } });
      const bundle = existing
        ? await prisma.bundle.update({
            where: { id: existing.id },
            data: { name: first.name, description: first.description || null, price: num(first.price)! },
          })
        : await prisma.bundle.create({
            data: {
              name: first.name,
              slug: slugify(bundleSku),
              description: first.description || null,
              price: num(first.price)!,
            },
          });

      if (existing) updated++;
      else created++;

      await prisma.bundleItem.deleteMany({ where: { bundleId: bundle.id } });
      for (const item of items) {
        const product = await prisma.product.findUnique({ where: { sku: item.sku } });
        if (!product) {
          errors.push({ message: `bundle ${bundleSku}: produk ${item.sku} belum diimpor — dilewati` });
          continue;
        }
        const variant = item.variantSku
          ? await prisma.productVariant.findUnique({ where: { sku: item.variantSku } })
          : null;
        await prisma.bundleItem.create({
          data: { bundleId: bundle.id, productId: product.id, variantId: variant?.id ?? null, qty: item.qty },
        });
      }
    } catch (err) {
      errors.push({
        message: `bundle ${bundleSku}: ${err instanceof Error ? err.message : "error"}`,
      });
    }
  }

  return { created, updated, errors };
}
