/**
 * Generate imports/harga-erp.csv dari snapshot Price List ERP.
 *
 *   Sumber : https://dutasablon.vercel.app/pricelist (snapshot 2026-12-26)
 *   Rumus  : harga jual = harga polos + tarif sablon 1 warna per qty
 *
 *   npx tsx scripts/gen-harga-erp.ts                                → tulis CSV
 *   npx tsx scripts/apply-harga.ts imports/harga-erp.csv            → terapkan ke DB aktif
 *   DATABASE_URL=<neon> npx tsx scripts/apply-harga.ts imports/harga-erp.csv → ke produksi
 *
 * Kategori sablon (GO CUP, PAPERCUP, CUP, CUP PET, STARINDO CUP, CUP INJECT)
 * memakai matrix tarif yang sama; kategori polos (LID, SEDOTAN, PLASTIK BERAS)
 * memakai harga polos tanpa tier. Bila harga ERP berubah, perbarui snapshot di
 * bawah lalu jalankan ulang generate + apply.
 */
import { writeFile } from "node:fs/promises";

const OUT = "imports/harga-erp.csv";

// ─── Snapshot Price List ERP ────────────────────────────────────────────────
// [sku, name, category, harga_polos]

const PRODUCTS: [string, string, string, number][] = [
  ["PRD-40132", "DSCUP 22OZ DATAR 7GR DK", "CUP", 398],
  // GO CUP (25)
  ["PRD-89356", "GCC 12OZ DATAR CLEAR", "GO CUP", 592],
  ["PRD-20094", "GCC 12OZ DATAR FROSTED", "GO CUP", 622],
  ["PRD-93010", "GCC 12OZ OVAL CLEAR", "GO CUP", 586],
  ["PRD-40532", "GCC 12OZ OVAL FROSTED", "GO CUP", 622],
  ["PRD-18129", "GCC 14OZ DATAR CLEAR", "GO CUP", 589],
  ["PRD-33528", "GCC 14OZ DATAR FROSTED", "GO CUP", 622],
  ["PRD-11685", "GCC 16OZ DATAR CLEAR", "GO CUP", 605],
  ["PRD-78003", "GCC 16OZ DATAR FROSTED", "GO CUP", 622],
  ["PRD-63585", "GOCUP PP 12OZ DATAR 5,2GR DK", "GO CUP", 301],
  ["DS-0115", "GOCUP PP 12OZ T DATAR 7GR DB", "GO CUP", 424],
  ["DS-0121", "GOCUP PP 14OZ DATAR 5,2GR DK", "GO CUP", 316],
  ["DS-0119", "GOCUP PP 14OZ OVAL 6GR DK", "GO CUP", 377],
  ["DS-0122", "GOCUP PP 16OZ DATAR 5,2GR DK", "GO CUP", 316],
  ["DS-0126", "GOCUP PP 16OZ OVAL 7GR DK", "GO CUP", 425],
  ["DS-0116", "GOCUP PP 16OZ T DATAR 7GR DB", "GO CUP", 424],
  ["DS-0108", "GOCUP PP 18OZ DATAR 7GR DK", "GO CUP", 400],
  ["DS-0112", "GOCUP PP 18OZ SLIM 7,5GR DB", "GO CUP", 458],
  ["DS-0107", "GOCUP PP 20OZ DATAR 7GR DK", "GO CUP", 421],
  ["DS-0120", "GOCUP PP 22OZ DATAR 7,5GR DK", "GO CUP", 455],
  ["DS-0025", "GOCUP PP 22OZ DATAR 9GR DB", "GO CUP", 530],
  ["DS-0125", "GOCUP PP 22OZ OVAL 7,5GR DB", "GO CUP", 438],
  ["DS-0124", "GOCUP PP 22OZ OVAL 9GR DB", "GO CUP", 529],
  ["DS-0113", "GOCUP PP 22OZ SLIM 7,5GR DB", "GO CUP", 450],
  ["PRD-41507", "GOODCUP PP 14OZ DATAR 7GR DK", "GO CUP", 423],
  ["DS-0140", "GOODCUP PP 22OZ OVAL 8GR DK", "GO CUP", 477],
  // PAPERCUP (5)
  ["DS-0014", "PAPERCUP 8OZ/9OZ PUTIH", "PAPERCUP", 293],
  ["DS-0095", "PAPERCUP 8OZ/9OZ HITAM", "PAPERCUP", 338],
  ["DS-0015", "PAPERCUP 16OZ DATAR", "PAPERCUP", 549],
  ["DS-0016", "PAPERCUP 22OZ DATAR", "PAPERCUP", 706],
  ["DS-0117", "PAPERCUP DW 8OZ PUTIH", "PAPERCUP", 773],
  // CUP PET (8)
  ["DS-0017", "PET 8OZ DATAR", "CUP PET", 350],
  ["DS-0018", "PET 12/14OZ FLAT", "CUP PET", 514],
  ["DS-0021", "PET 12OZ OVAL", "CUP PET", 452],
  ["DS-0019", "PET 14OZ OVAL", "CUP PET", 470],
  ["DS-0020", "PET 16OZ FLAT", "CUP PET", 531],
  ["PRD-18639", "NALA HIJAU 12OZ FLAT PET", "CUP PET", 495],
  ["PRD-56544", "NALA PUTIH 12OZ FLAT PET", "CUP PET", 495],
  ["PRD-29714", "ICED COFFEE  PRINTING 12OZ FLAT  PET", "CUP PET", 604],
  // STARINDO CUP (10)
  ["DS-0002", "SJP 12OZ DATAR 7GR DB", "STARINDO CUP", 456],
  ["DS-0003", "SJP 12OZ OVAL 7GR DB", "STARINDO CUP", 468],
  ["DS-0005", "SJP PP 14OZ DATAR 7GR DB", "STARINDO CUP", 465],
  ["DS-0006", "SJP PP 14OZ OVAL 8GR DB", "STARINDO CUP", 515],
  ["DS-0008", "SJP PP 16OZ DATAR 7GR DB", "STARINDO CUP", 465],
  ["DS-0009", "SJP PP 16OZ OVAL 8GR DB", "STARINDO CUP", 524],
  ["DS-0010", "SJP PP 18OZ DATAR 8GR DB", "STARINDO CUP", 525],
  ["DS-0011", "SJP PP 18OZ OVAL 8GR DB", "STARINDO CUP", 526],
  ["DS-0012", "SJP 22OZ DATAR 9,5GR DB", "STARINDO CUP", 594],
  ["DS-0013", "SJP 22OZ OVAL 9,5GR DB", "STARINDO CUP", 598],
  // CUP INJECT (8)
  ["DS-0100", "INJECT 12OZ FLAT CLEAR", "CUP INJECT", 673],
  ["DS-0143", "INJECT 12OZ FLAT FROSTED", "CUP INJECT", 670],
  ["DS-0130", "INJECT 12OZ OVAL CLEAR", "CUP INJECT", 657],
  ["DS-0131", "INJECT 12OZ OVAL FROSTED", "CUP INJECT", 657],
  ["DS-0098", "INJECT 14OZ FLAT CLEAR", "CUP INJECT", 739],
  ["DS-0127", "INJECT 14OZ FLAT FROSTED", "CUP INJECT", 743],
  ["DS-0099", "INJECT 16OZ FLAT CLEAR", "CUP INJECT", 811],
  ["DS-0144", "INJECT 16OZ FLAT FROSTED", "CUP INJECT", 805],
  // Polos — tanpa tarif sablon, tanpa tier
  ["DS-0045", "SEDOTAN 6MM UNIVERSAL", "SEDOTAN", 34],
  ["DS-0047", "SEDOTAN 12MM UNIVERSAL", "SEDOTAN", 114],
  ["DS-0050", "LID CEMBUNG DB", "LID CUP", 193],
  ["DS-0049", "LID CEMBUNG DK", "LID CUP", 237],
  ["DS-0056", "LID CEMBUNG UNIVERSAL", "LID CUP", 81],
  ["DS-0052", "LID DATAR DB", "LID CUP", 133],
  ["DS-0051", "LID DATAR DK", "LID CUP", 213],
  ["PRD-87565", "LID SEALER COSTUM", "LID CUP", 211],
  ["PRD-81270", "LID SEALER POLOS ISI  1200", "LID CUP", 36],
  ["DS-0054", "LID CEMBUNG PET 8OZ", "LID PET", 216],
  ["DS-0129", "LID DATAR PET", "LID PET", 193],
  ["DS-0055", "LID STRAWLES DB", "LID PET", 202],
  ["PRD-46301", "LID STRAWLES DK", "LID PET", 188],
  ["DS-0053", "LID STRAWLES PET", "LID PET", 181],
  ["DS-0106", "LID INJECT SAMBUNG CLEAR", "LID INJECT", 299],
  ["DS-0128", "LID INJECT SAMBUNG FROSTED", "LID INJECT", 326],
  ["DS-0132", "LID INJECT SAMBUNG HITAM", "LID INJECT", 331],
  ["PRD-46499", "LID INJECT SAMBUNG MERAH", "LID INJECT", 386],
  ["DS-0141", "LID INJECT SAMBUNG OREN", "LID INJECT", 411],
  ["DS-0142", "LID INJECT FLIP CLEAR", "LID INJECT", 461],
  ["DS-0096", "LID PAPERCUP 8/9OZ PUTIH", "LID PAPERCUP", 184],
  ["DS-0097", "LID PAPERCUP 8/9OZ HITAM", "LID PAPERCUP", 290],
  ["PRD-59375", "LID PAPERCUP DW 8OZ HITAM", "LID PAPERCUP", 308],
  ["DS-0064", "ZAKAT FITRAH BIRU 3KG", "PLASTIK BERAS", 314],
  ["DS-0063", "ZAKAT FITRAH HIJAU 3KG", "PLASTIK BERAS", 314],
  ["DS-0065", "ZAKAT FITRAH MERAH 3KG", "PLASTIK BERAS", 314],
];

/** Kategori yang harganya termasuk sablon 1 warna (ada matrix tarif per qty). */
const SABLON_CATEGORIES = new Set(["GO CUP", "PAPERCUP", "CUP", "CUP PET", "STARINDO CUP", "CUP INJECT"]);

/** Matrix tarif sablon 1 warna ERP — seragam untuk semua kategori sablon. */
const TARIFF = [
  { minQty: 500, add: 250 },
  { minQty: 1000, add: 180 },
  { minQty: 3000, add: 158 },
  { minQty: 5000, add: 150 },
  { minQty: 10000, add: 134 },
  { minQty: 20000, add: 111 },
];

/** Tarif terkecil (qty 500) dipakai sebagai harga dasar/entry. */
const BASE_ADD = 250;

const TIER_COUNT = TARIFF.length;

const HEADER =
  "sku,name,category,base_price,stock," +
  Array.from({ length: TIER_COUNT }, (_, i) => `tier${i + 1}_min_qty,tier${i + 1}_price`)
    .join(",") +
  ",clear_tiers,is_active";

const esc = (v: string) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

async function main(): Promise<void> {
  const lines = PRODUCTS.map(([sku, name, category, polos]) => {
    const sablon = SABLON_CATEGORIES.has(category);
    const base = sablon ? polos + BASE_ADD : polos;
    const tiers = sablon ? TARIFF.map((t) => ({ minQty: t.minQty, price: polos + t.add })) : [];
    const cells: (string | number)[] = [sku, esc(name), esc(category), base, ""];
    for (let i = 0; i < TIER_COUNT; i++) {
      cells.push(tiers[i]?.minQty ?? "", tiers[i]?.price ?? "");
    }
    cells.push(sablon ? "" : "1", "1"); // clear_tiers, is_active
    return cells.join(",");
  });

  await writeFile(OUT, "\uFEFF" + `${HEADER}\n${lines.join("\n")}\n`, "utf8");
  console.log(`CSV ditulis: ${OUT} (${lines.length} produk — ${PRODUCTS.filter(([, , c]) => SABLON_CATEGORIES.has(c)).length} sablon ber-tier)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
