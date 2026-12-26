/**
 * Isi harga & stok contoh untuk produk hasil impor ERP.
 *
 *   npx tsx scripts/apply-harga.ts --generate            → tulis imports/harga-contoh.csv dari aturan bawaan
 *   npx tsx scripts/apply-harga.ts [csv]                 → terapkan CSV ke DB aktif (default: CSV di atas)
 *   DATABASE_URL=<neon> npx tsx scripts/apply-harga.ts   → terapkan ke database lain (produksi)
 *
 * Aturan harga (bawaan) mengikuti kategori + ukuran (oz/ml) pada nama produk;
 * hasilkan CSV dulu, sunting bila perlu, baru terapkan. Idempotent: bisa dijalankan
 * berulang tanpa menduplikasi tier harga.
 *
 * Kolom CSV: base_price & is_active selalu diterapkan; stock kosong = stok tidak
 * diubah; clear_tiers=1 = hapus tier; tier1..tier4 (min_qty+price) menggantikan
 * seluruh tier bila terisi. Snapshot harga ERP: scripts/gen-harga-erp.ts.
 */
import { readFile, writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { round50, suggestPrice } from "@/lib/harga";

const prisma = new PrismaClient();

const CSV_DEFAULT = "imports/harga-contoh.csv";

// ─── Generate CSV ───────────────────────────────────────────────────────────

async function generate(): Promise<void> {
  const products = await prisma.product.findMany({
    orderBy: { name: "asc" },
    include: {
      category: { select: { name: true } },
      priceTiers: { where: { variantId: null }, select: { id: true } },
    },
  });

  const header =
    "sku,name,category,base_price,stock,tier1_min_qty,tier1_price,tier2_min_qty,tier2_price,is_active";
  const lines = products.map((p) => {
    const price = Number(p.basePrice) > 0 ? Number(p.basePrice) : suggestPrice(p.category?.name ?? null, p.name);
    const stock = p.stock > 0 ? p.stock : 300;
    // Produk yang sudah punya tier (mis. hasil seed/ERP) → kolom tier dikosongkan,
    // tier lamanya dipertahankan saat diterapkan.
    const hasTiers = p.priceTiers.length > 0;
    const t1 = hasTiers ? "" : String(round50(price * 0.9));
    const t2 = hasTiers ? "" : String(round50(price * 0.8));
    const esc = (v: string) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    return [
      p.sku,
      esc(p.name),
      esc(p.category?.name ?? ""),
      String(price),
      String(stock),
      hasTiers ? "" : "100",
      t1,
      hasTiers ? "" : "500",
      t2,
      "1",
    ].join(",");
  });

  await writeFile(CSV_DEFAULT, `\uFEFF${header}\n${lines.join("\n")}\n`, "utf8");
  console.log(`CSV ditulis: ${CSV_DEFAULT} (${lines.length} produk — sunting lalu jalankan tanpa --generate)`);
}

// ─── Terapkan CSV ───────────────────────────────────────────────────────────

interface HargaRow {
  sku: string;
  basePrice: number;
  /** null = kolom kosong → stok produk tidak diubah. */
  stock: number | null;
  tiers: { minQty: number; pricePerUnit: number }[];
  /** true = hapus semua tier (kolom clear_tiers = 1). */
  clearTiers: boolean;
  isActive: boolean;
}

function parseCsv(text: string): HargaRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  const rows: HargaRow[] = [];
  for (const line of lines.slice(1)) {
    // pemisah koma sederhana (nama di-quote bila mengandung koma)
    const cells: string[] = [];
    let cur = "";
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if (ch === "," && !quoted) {
        cells.push(cur);
        cur = "";
      } else cur += ch;
    }
    cells.push(cur);
    const num = (i: number) => {
      const raw = i >= 0 ? (cells[i] ?? "").trim() : "";
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    };
    const sku = (cells[idx("sku")] ?? "").trim();
    if (!sku) continue;
    const tiers: { minQty: number; pricePerUnit: number }[] = [];
    for (let i = 1; i <= 4; i++) {
      const minQty = num(idx(`tier${i}_min_qty`));
      const pricePerUnit = num(idx(`tier${i}_price`));
      if (minQty && pricePerUnit) tiers.push({ minQty, pricePerUnit });
    }
    tiers.sort((a, b) => a.minQty - b.minQty);
    rows.push({
      sku,
      basePrice: num(idx("base_price")) ?? 0,
      stock: num(idx("stock")),
      tiers,
      clearTiers: (cells[idx("clear_tiers")] ?? "").trim() === "1",
      isActive: (cells[idx("is_active")] ?? "1").trim() !== "0",
    });
  }
  return rows;
}

async function apply(csvPath: string): Promise<void> {
  const text = await readFile(csvPath, "utf8");
  const rows = parseCsv(text);
  let updated = 0;
  let missing = 0;

  for (const r of rows) {
    const product = await prisma.product.findUnique({
      where: { sku: r.sku },
      select: { id: true },
    });
    if (!product) {
      missing += 1;
      continue;
    }
    await prisma.product.update({
      where: { id: product.id },
      data: {
        basePrice: r.basePrice,
        isActive: r.isActive,
        // kolom stok kosong = pertahankan stok yang sudah ada
        ...(r.stock !== null ? { stock: r.stock } : {}),
      },
    });
    updated += 1;
    // clear_tiers / kolom tier terisi → ganti seluruh tier grosir produk ini.
    if (r.clearTiers || r.tiers.length) {
      await prisma.priceTier.deleteMany({ where: { productId: product.id, variantId: null } });
    }
    if (r.tiers.length) {
      await prisma.priceTier.createMany({
        data: r.tiers.map((t) => ({ productId: product.id, variantId: null, ...t })),
      });
    }
  }

  console.log(
    `Selesai ✔  ${updated} produk diperbarui · ${missing} SKU tidak ditemukan · tier grosir ikut ditulis`,
  );
}

// ─── CLI ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const arg = process.argv[2];
  if (arg === "--generate") {
    await generate();
  } else {
    await apply(arg ?? CSV_DEFAULT);
  }
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
