/**
 * CLI impor katalog ERP ke database toko.
 *
 * Pemakaian:
 *   npx tsx scripts/import-catalog.ts imports/katalog.csv [imports/bundles.csv]
 *   (file .csv maupun .xlsx/.xls didukung)
 *
 * Format kolom dilihat di imports/katalog.example.csv & imports/bundles.example.csv
 * serta PRD v2.1 §7.2.
 */
import { readFile } from "node:fs/promises";
import { importBundles, importCatalog, type RowSource } from "@/lib/import/catalog";

/** Baca file sebagai RowSource: biner untuk Excel, teks untuk CSV. */
async function readSource(path: string): Promise<RowSource> {
  const buf = await readFile(path);
  return /\.(xlsx|xls)$/i.test(path) ? new Uint8Array(buf) : buf.toString("utf8");
}

async function main() {
  const catalogPath = process.argv[2];
  const bundlesPath = process.argv[3];

  if (!catalogPath) {
    console.error("Pemakaian: npx tsx scripts/import-catalog.ts <katalog.csv|.xlsx> [bundles.csv|.xlsx]");
    process.exit(1);
  }

  const filename = catalogPath.split(/[\\/]/).pop() ?? catalogPath;
  const catalogSource = await readSource(catalogPath);
  const summary = await importCatalog(catalogSource, filename);

  console.log("── Impor katalog ─────────────────────────");
  console.log(`File       : ${summary.filename}`);
  console.log(`Baris     : ${summary.rowCount}`);
  console.log(`Produk baru     : ${summary.created}`);
  console.log(`Produk diperbarui: ${summary.updated}`);
  console.log(`Error      : ${summary.errors.length}`);
  for (const e of summary.errors) {
    console.log(`  - baris ${e.line ?? "?"} ${e.sku ? `[${e.sku}]` : ""}: ${e.message}`);
  }

  if (bundlesPath) {
    const bundlesSource = await readSource(bundlesPath);
    const bundlesName = bundlesPath.split(/[\\/]/).pop() ?? bundlesPath;
    const result = await importBundles(bundlesSource, bundlesName);
    console.log("── Impor bundling ─────────────────────────");
    console.log(`Bundle baru      : ${result.created}`);
    console.log(`Bundle diperbarui : ${result.updated}`);
    for (const e of result.errors) console.log(`  - ${e.message}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
