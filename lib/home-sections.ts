/**
 * Konfigurasi bagian tampilan beranda — tipe, label, default, dan parser murni
 * (tanpa prisma) supaya bisa dipakai halaman toko MAUPUN komponen client admin.
 *
 * Semua parser defensif: data lama/rusak jatuh ke default.
 */

// ─── Bagian (section) beranda ───────────────────────────────────────────────

export type HomeSectionKey =
  | "hero"
  | "trustStrip"
  | "caraPesan"
  | "flashSale"
  | "kategori"
  | "produk"
  | "testimoni"
  | "lokasi";

export interface HomeSection {
  key: HomeSectionKey;
  enabled: boolean;
}

export const SECTION_KEYS: HomeSectionKey[] = [
  "hero",
  "trustStrip",
  "caraPesan",
  "flashSale",
  "kategori",
  "produk",
  "testimoni",
  "lokasi",
];

export const SECTION_LABELS: Record<HomeSectionKey, string> = {
  hero: "Hero & Promo (voucher / paket hemat)",
  trustStrip: "Strip Keunggulan",
  caraPesan: "Cara Pesan 3 Langkah",
  flashSale: "Flash Sale",
  kategori: "Kategori Pilihan",
  produk: "Grid Produk",
  testimoni: "Testimoni Pelanggan",
  lokasi: "Lokasi Toko (Google Maps)",
};

export const DEFAULT_HOME_SECTIONS: HomeSection[] = SECTION_KEYS.map((key) => ({
  key,
  enabled: true,
}));

/** Urutan section yang tersimpan (dipakai parser agar section baru ikut aktif). */
export function parseSections(value: unknown): HomeSection[] {
  if (!Array.isArray(value)) return DEFAULT_HOME_SECTIONS;
  const seen = new Set<HomeSectionKey>();
  const out: HomeSection[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const raw = item as Record<string, unknown>;
    const key = typeof raw.key === "string" ? raw.key : "";
    if (!SECTION_KEYS.includes(key as HomeSectionKey) || seen.has(key as HomeSectionKey)) continue;
    seen.add(key as HomeSectionKey);
    out.push({ key: key as HomeSectionKey, enabled: raw.enabled !== false });
  }
  for (const key of SECTION_KEYS) {
    if (!seen.has(key)) out.push({ key, enabled: true });
  }
  return out;
}

// ─── List baris (trust point, strip keunggulan, cara pesan, testimoni) ──────

export const MAX_LIST_ITEMS = 6;

export type TrustStripItem = {
  icon: string;
  title: string;
  desc: string;
};

export type StepItem = {
  title: string;
  desc: string;
};

export type TestimonialItem = {
  quote: string;
  name: string;
  role: string;
};

export const DEFAULT_TRUST_STRIP: TrustStripItem[] = [
  { icon: "🏭", title: "Produksi Sendiri", desc: "Kualitas & harga pabrik, tanpa perantara" },
  { icon: "🛡️", title: "Garansi 3×24 Jam", desc: "Retur jika cacat cetak / salah kirim" },
  { icon: "📉", title: "Makin Banyak Makin Murah", desc: "Tier harga grosir otomatis per jumlah" },
  { icon: "🚚", title: "Kirim Se-Indonesia", desc: "Packing rapi, kirim via ekspedisi terpercaya" },
];

export const DEFAULT_STEPS: StepItem[] = [
  {
    title: "Pilih Produk & Jumlah",
    desc: "Harga per pcs turun otomatis sesuai jumlah — langsung terlihat di keranjang.",
  },
  {
    title: "Isi Alamat & Bayar",
    desc: "Bayar online (QRIS/VA/e-wallet) atau transfer bank. Batas bayar mengikuti pengaturan.",
  },
  {
    title: "Kirim Logo & Pantau",
    desc: "Kirim file desain/logo ke admin via WA. Produksi jalan, pesanan bisa dilacak kapan saja.",
  },
];

export const DEFAULT_TESTIMONIALS: TestimonialItem[] = [
  {
    quote:
      "Cup untuk katering sablon rapi & warnanya sesuai desain. Order berulang tiap bulan, tidak pernah zonk.",
    name: "Bu Ratna",
    role: "Katering & Frozen Food",
  },
  {
    quote:
      "1.000 cup buat event selesai sebelum H-day. Admin fast respon di WhatsApp, revisi desain cepat.",
    name: "Dinda",
    role: "Event Organizer",
  },
  {
    quote:
      "Harga grosirnya jujur, di web langsung kelihatan makin murah kalau jumlahnya banyak. Recommended buat kedai kopi.",
    name: "Pak Hendra",
    role: "Kafe & Coffee Shop",
  },
];

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * List baris objektif. Array kosong (sengaja dihapus admin) menghasilkan [];
 * key tidak ada sama sekali → default.
 */
export function parseObjectList<T extends object>(
  value: unknown,
  defaults: T[],
  keys: (keyof T & string)[],
  max = MAX_LIST_ITEMS,
): T[] {
  if (!Array.isArray(value)) return defaults;
  const out: T[] = [];
  for (const item of value) {
    if (!isObj(item)) continue;
    const row: Record<string, string> = {};
    for (const k of keys) {
      row[k] = typeof item[k] === "string" ? (item[k] as string).trim() : "";
    }
    if (keys.every((k) => !row[k])) continue; // baris kosong dilewati
    out.push(row as unknown as T);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * List string (mis. trust point di bawah hero). Menerima array string ATAU
 * array objek satu field (hasil komponen RepeatableList) — nilai objek dipakai
 * sebagai stringnya.
 */
export function parseStringList(value: unknown, defaults: string[], max = MAX_LIST_ITEMS): string[] {
  if (!Array.isArray(value)) return defaults;
  return value
    .map((v) => {
      if (typeof v === "string") return v;
      if (isObj(v)) {
        const found = Object.values(v).find((x): x is string => typeof x === "string");
        return found ?? "";
      }
      return "";
    })
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

// ─── Flash sale ─────────────────────────────────────────────────────────────

export interface FlashSaleSettings {
  /** "auto" = produk ber-tier diskon; "manual" = produk dipilih di admin. */
  mode: "manual" | "auto";
  productIds: string[];
  maxItems: number;
  badge: string;
  /** Nilai datetime-local ("YYYY-MM-DDTHH:mm"); null = hitung mundur tengah malam. */
  endsAt: string | null;
}

export const DEFAULT_FLASH_SALE: FlashSaleSettings = {
  mode: "auto",
  productIds: [],
  maxItems: 8,
  badge: "Harga Spesial",
  endsAt: null,
};

export function parseFlashSale(value: unknown): FlashSaleSettings {
  const raw = isObj(value) ? value : {};
  const maxRaw = typeof raw.maxItems === "number" && Number.isFinite(raw.maxItems) ? raw.maxItems : 8;
  return {
    mode: raw.mode === "manual" ? "manual" : "auto",
    productIds: Array.isArray(raw.productIds)
      ? raw.productIds
          .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          .slice(0, 60)
      : [],
    maxItems: Math.min(24, Math.max(1, Math.round(maxRaw))),
    badge: typeof raw.badge === "string" && raw.badge.trim() ? raw.badge.trim() : DEFAULT_FLASH_SALE.badge,
    endsAt: typeof raw.endsAt === "string" && raw.endsAt.trim() ? raw.endsAt.trim() : null,
  };
}
