/**
 * Konversi ekspor stok produk ERP → format CSV impor katalog toko.
 *
 * Pemakaian:
 *   npx tsx scripts/convert-erp-stock.ts [input.csv] [output.csv]
 *   default: imports/erp/stok-produk-2026-12-25.csv → imports/katalog-erp-2026-12-25.csv
 *
 * Pemetaan kolom ERP:
 *   product_code → sku (SKU ERP identik — join key impor berikutnya)
 *   id           → external_ref
 *   name         → name
 *   category     → category (auto-upsert di toko)
 *   product_units→ deskripsi "Satuan besar: dus = 1000 pcs; …"
 *
 * Aturan sesuai keputusan awal:
 *   - hanya baris dengan nama terisi, is_active = true, kategori ≠ LAYANAN
 *   - duplikat product_code dibuang (baris lanjutan kosong dari ekspor ERP)
 *   - base_price = 0 & stok kosong (dihitung nanti) → is_active = tidak
 *     agar disembunyikan dari storefront sampai harga diisi
 */
import { readFile, writeFile } from "node:fs/promises";
import Papa from "papaparse";

const INPUT = process.argv[2] ?? "imports/erp/stok-produk-2026-12-25.csv";
const OUTPUT = process.argv[3] ?? "imports/katalog-erp-2026-12-25.csv";

interface ErpRow {
  data_type?: string;
  id?: string;
  product_code?: string;
  name?: string;
  category?: string;
  base_price?: string;
  stock_qty?: string;
  physical_stock?: string;
  is_active?: string;
  product_units?: string;
}

interface UnitInfo {
  unit_name?: string;
  multiplier?: number;
}

const COLUMNS = [
  "sku",
  "external_ref",
  "name",
  "category",
  "description",
  "base_price",
  "unit_label",
  "is_pre_order",
  "lead_time_days",
  "stock",
  "variant_sku",
  "variant_name",
  "variant_stock",
  "variant_price_override",
  "tier_min_qty",
  "tier_price_per_unit",
  "image_url",
  "is_active",
];

function packingDescription(raw?: string): string {
  if (!raw) return "";
  try {
    const units = JSON.parse(raw) as UnitInfo[];
    if (!Array.isArray(units)) return "";
    const besar = units
      .filter((u) => u.unit_name && Number(u.multiplier) > 1)
      .map((u) => `${u.unit_name} = ${Number(u.multiplier)} pcs`);
    return besar.length > 0 ? `Satuan besar: ${besar.join("; ")}.` : "";
  } catch {
    return "";
  }
}

async function main() {
  const csv = await readFile(INPUT, "utf8");
  const parsed = Papa.parse<ErpRow>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.replace(/^\uFEFF/, "").trim().toLowerCase(),
  });

  const seen = new Set<string>();
  const out: Record<string, string>[] = [];
  const skipped = { layanan: 0, nonaktif: 0, duplikat: 0, tanpaNama: 0 };

  for (const row of parsed.data) {
    const name = (row.name ?? "").trim();
    const sku = (row.product_code ?? "").trim();
    if (!sku) continue;
    if (!name) {
      skipped.tanpaNama++;
      continue;
    }
    if ((row.category ?? "").trim().toUpperCase() === "LAYANAN") {
      skipped.layanan++;
      continue;
    }
    if ((row.is_active ?? "").trim().toLowerCase() !== "true") {
      skipped.nonaktif++;
      continue;
    }
    if (seen.has(sku)) {
      skipped.duplikat++;
      continue;
    }
    seen.add(sku);

    out.push({
      sku,
      external_ref: (row.id ?? "").trim(),
      name,
      category: (row.category ?? "").trim(),
      description: packingDescription(row.product_units),
      base_price: "0",
      unit_label: "pcs",
      is_active: "tidak", // sembunyikan dari storefront sampai harga diisi
    });
  }

  const result = Papa.unparse(out, { columns: COLUMNS });
  await writeFile(OUTPUT, result, "utf8");

  console.log("✔ Konversi ERP → katalog toko");
  console.log(`Input            : ${INPUT} (${parsed.data.length} baris)`);
  console.log(`Output           : ${OUTPUT} (${out.length} produk)`);
  console.log(
    `Dibuang          : ${skipped.tanpaNama} baris kosong, ${skipped.duplikat} duplikat, ${skipped.layanan} layanan, ${skipped.nonaktif} non-aktif`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
