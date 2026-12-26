/**
 * Sinkronkan foto produk dari folder public/images/products → ProductImage.
 *
 *   npx tsx scripts/set-gambar.ts            → pasang foto + lepas yang filenya sudah dihapus
 *   npx tsx scripts/set-gambar.ts --kering   → pratinjau saja tanpa menulis DB
 *
 * Nama file = SKU produk:
 *   DS-0017.png      → foto utama DS-0017
 *   DS-0017-2.png    → foto kedua (DS-0017-3, dst. menyusul urut)
 *   PRD-89356.jpg / DS-0017.webp juga dikenali.
 *
 * URL disimpan relatif (/images/products/…) supaya tetap benar walau domain ganti.
 * Menimpa semua foto produk yang punya file (sama seperti simpan di form admin),
 * termasuk foto lama di level varian (placeholder seed) — foto folder selalu jadi
 * gambar utama. Foto hasil upload Vercel Blob / URL manual ikut tertimpa; jalankan
 * skrip ini hanya bila ingin kembali ke foto folder.
 *
 * DATABASE_URL=<neon> npx tsx scripts/set-gambar.ts → jalankan terhadap DB lain.
 */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DIR = path.join(process.cwd(), "public", "images", "products");
const URL_PREFIX = "/images/products/";
const EXT = /\.(png|jpe?g|webp|avif)$/i;

async function main(): Promise<void> {
  const dry = process.argv.includes("--kering");

  let files: string[];
  try {
    files = await readdir(DIR);
  } catch {
    console.error(`Folder tidak ditemukan: ${DIR}`);
    process.exit(1);
  }

  const products = await prisma.product.findMany({ select: { id: true, sku: true } });
  const bySku = new Map(products.map((p) => [p.sku.toUpperCase(), p]));

  // kelompokkan file per SKU: SKU.png, SKU-2.png, SKU-3.png, …
  const groups = new Map<string, { file: string; order: number }[]>();
  const unmatched: string[] = [];
  for (const f of files) {
    if (!EXT.test(f)) continue;
    const base = f.replace(EXT, "");
    let sku = base.toUpperCase();
    let order = 1;
    if (!bySku.has(sku)) {
      const m = base.match(/^(.+)-(\d+)$/); // SKU-2 → foto kedua
      if (m && bySku.has(m[1].toUpperCase())) {
        sku = m[1].toUpperCase();
        order = Number(m[2]);
      } else {
        unmatched.push(f);
        continue;
      }
    }
    const arr = groups.get(sku) ?? [];
    arr.push({ file: f, order });
    groups.set(sku, arr);
  }

  let attached = 0;
  for (const [sku, list] of groups) {
    const product = bySku.get(sku)!;
    list.sort((a, b) => a.order - b.order);
    const urls = list.map((x) => `${URL_PREFIX}${x.file}`);
    if (dry) {
      console.log(`[kering] ${sku} → ${urls.join(", ")}`);
    } else {
      await prisma.productImage.deleteMany({ where: { productId: product.id, variantId: null } });
      // Foto lama di level varian (mis. placeholder seed) disingkirkan supaya
      // foto dari folder ini yang tampil sebagai gambar utama.
      await prisma.productImage.deleteMany({ where: { productId: product.id, variantId: { not: null } } });
      await prisma.productImage.createMany({
        data: urls.map((url, i) => ({ productId: product.id, variantId: null, url, position: i })),
      });
    }
    attached += 1;
  }

  // lepas foto folder yang filenya sudah dihapus dari folder
  const managed = await prisma.productImage.findMany({
    where: { url: { startsWith: URL_PREFIX } },
    select: { id: true, productId: true },
  });
  const detachedSkus = new Set<string>();
  for (const row of managed) {
    const product = products.find((p) => p.id === row.productId);
    if (product && groups.has(product.sku.toUpperCase())) continue; // file-nya masih ada
    detachedSkus.add(row.productId);
  }
  let detached = 0;
  if (detachedSkus.size) {
    if (dry) {
      for (const pid of detachedSkus) {
        const p = products.find((x) => x.id === pid);
        console.log(`[kering] lepas foto folder ${p?.sku ?? pid}`);
      }
    } else {
      for (const pid of detachedSkus) {
        await prisma.productImage.deleteMany({
          where: { productId: pid, url: { startsWith: URL_PREFIX } },
        });
      }
    }
    detached = detachedSkus.size;
  }

  console.log(
    `${dry ? "[kering] " : ""}Selesai ✔  ${attached} produk dipasangi foto · ${detached} dilepas` +
      (unmatched.length ? ` · ${unmatched.length} file tanpa SKU cocok (${unmatched.join(", ")})` : ""),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
