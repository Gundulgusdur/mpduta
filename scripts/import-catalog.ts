/**
 * CLI impor katalog ERP ke database toko.
 *
 * Pemakaian:
 *   npx tsx scripts/import-catalog.ts imports/katalog.csv [imports/bundles.csv]
 *
 * Format kolom dilihat di imports/katalog.example.csv & imports/bundles.example.csv
 * serta PRD v2.1 §7.2.
 */
import { readFile } from "node:fs/promises";
import { importBundles, importCatalog } from "@/lib/import/catalog";

async function main() {
  const catalogPath = process.argv[2];
  const bundlesPath = process.argv[3];

  if (!catalogPath) {
    console.error("Pemakaian: npx tsx scripts/import-catalog.ts <katalog.csv> [bundles.csv]");
    process.exit(1);
  }

  const catalogCsv = await readFile(catalogPath, "utf8");
  const filename = catalogPath.split(/[\\/]/).pop() ?? catalogPath;
  const summary = await importCatalog(catalogCsv, filename);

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
    const bundlesCsv = await readFile(bundlesPath, "utf8");
    const result = await importBundles(bundlesCsv);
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
