import { prisma } from "@/lib/prisma";

/**
 * Pengaturan toko tersimpan di tabel SiteSetting (key → JSON):
 * - "toko"    : biaya penanganan, loyalitas, pengiriman, pembayaran
 * - "profil"  : identitas & alamat toko (dipakai storefront, faktur, label)
 * - "beranda" : konten hero beranda
 * Semua parser bersifat defensif — nilai lama/rusak jatuh ke default.
 */

// ─── Pengaturan "toko" ──────────────────────────────────────────────────────

export interface LoyaltySettings {
  enabled: boolean;
  everyNthOrder: number;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  maxDiscount: number | null;
  minPurchase: number | null;
  validDays: number;
}

export interface StoreSettings {
  handlingFee: number;
  loyalty: LoyaltySettings;
  shipping: {
    /** Minimal belanja untuk gratis ongkir (null = nonaktif). */
    freeShippingMin: number | null;
    /** Catatan singkat pengiriman yang tampil di checkout. */
    note: string;
  };
  payment: {
    /** Batas waktu pembayaran dalam jam. */
    expiryHours: number;
  };
}

export const DEFAULT_SETTINGS: StoreSettings = {
  handlingFee: 2000,
  loyalty: {
    enabled: false,
    everyNthOrder: 5,
    discountType: "PERCENT",
    discountValue: 5,
    maxDiscount: 25000,
    minPurchase: 200000,
    validDays: 45,
  },
  shipping: {
    freeShippingMin: null,
    note: "",
  },
  payment: {
    expiryHours: 24,
  },
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

const numOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export function parseStoreSettings(value: unknown): StoreSettings {
  const raw = isObj(value) ? value : {};
  const loyalty = isObj(raw.loyalty) ? raw.loyalty : {};
  const shipping = isObj(raw.shipping) ? raw.shipping : {};
  const payment = isObj(raw.payment) ? raw.payment : {};

  return {
    handlingFee: Math.max(0, num(raw.handlingFee, DEFAULT_SETTINGS.handlingFee)),
    loyalty: {
      enabled: loyalty.enabled === true,
      everyNthOrder: Math.max(2, Math.round(num(loyalty.everyNthOrder, 5))),
      discountType: loyalty.discountType === "FIXED" ? "FIXED" : "PERCENT",
      discountValue: Math.max(1, num(loyalty.discountValue, 5)),
      maxDiscount: numOrNull(loyalty.maxDiscount),
      minPurchase: numOrNull(loyalty.minPurchase),
      validDays: Math.max(1, Math.round(num(loyalty.validDays, 45))),
    },
    shipping: {
      freeShippingMin: numOrNull(shipping.freeShippingMin),
      note: typeof shipping.note === "string" ? shipping.note : "",
    },
    payment: {
      expiryHours: Math.max(1, Math.round(num(payment.expiryHours, 24))),
    },
  };
}

// ─── Profil toko "profil" ───────────────────────────────────────────────────

export interface StoreAddress {
  pic: string;
  phone: string;
  line1: string;
  district: string;
  city: string;
  province: string;
  postalCode: string;
}

export interface StoreProfile {
  name: string;
  tagline: string;
  description: string;
  logoUrl: string;
  whatsapp: string;
  instagram: string;
  hours: string;
  /** Rekening bank untuk transfer manual 0% fee. */
  bankName: string;
  bankAccount: string;
  address: StoreAddress;
}

export function defaultProfile(): StoreProfile {
  return {
    name: process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup",
    tagline: "CUP & PACKAGING CUSTOM",
    description:
      "Sablon cup plastik & packaging custom — harga grosir transparan, desain disepakati via WhatsApp setelah pesanan masuk.",
    logoUrl: "",
    whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "",
    instagram: "",
    hours: "Senin–Sabtu · 08.00–17.00 WIB",
    bankName: "BCA",
    bankAccount: "",
    address: {
      pic: "",
      phone: "",
      line1: "",
      district: "",
      city: "",
      province: "",
      postalCode: "",
    },
  };
}

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);

export function parseStoreProfile(value: unknown): StoreProfile {
  const fb = defaultProfile();
  const raw = isObj(value) ? value : {};
  const addr = isObj(raw.address) ? raw.address : {};
  return {
    name: str(raw.name, "").trim() || fb.name,
    tagline: str(raw.tagline, fb.tagline),
    description: str(raw.description, fb.description),
    logoUrl: str(raw.logoUrl, ""),
    whatsapp: str(raw.whatsapp, fb.whatsapp),
    instagram: str(raw.instagram, ""),
    hours: str(raw.hours, fb.hours),
    bankName: str(raw.bankName, fb.bankName),
    bankAccount: str(raw.bankAccount, fb.bankAccount),
    address: {
      pic: str(addr.pic, ""),
      phone: str(addr.phone, ""),
      line1: str(addr.line1, ""),
      district: str(addr.district, ""),
      city: str(addr.city, ""),
      province: str(addr.province, ""),
      postalCode: str(addr.postalCode, ""),
    },
  };
}

// ─── Konten beranda "beranda" ───────────────────────────────────────────────

export interface HomeContent {
  heroBadge: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  trustPoints: string[];
}

export function defaultHomeContent(): HomeContent {
  return {
    heroBadge: "Toko Resmi · Produksi Sendiri",
    heroTitle: "Sablon Cup Plastik &",
    heroHighlight: "Packaging Custom",
    heroSubtitle:
      "Harga grosir makin murah sesuai jumlah. Desain/logo disepakati via WhatsApp setelah pesanan masuk.",
    trustPoints: [
      "Garansi retur 3×24 jam",
      "Tier harga transparan",
      "Pre-order dengan lead time jelas",
    ],
  };
}

export function parseHomeContent(value: unknown): HomeContent {
  const fb = defaultHomeContent();
  const raw = isObj(value) ? value : {};
  const points = Array.isArray(raw.trustPoints)
    ? raw.trustPoints.filter((p): p is string => typeof p === "string").slice(0, 3)
    : [];
  return {
    heroBadge: str(raw.heroBadge, fb.heroBadge),
    heroTitle: str(raw.heroTitle, fb.heroTitle),
    heroHighlight: str(raw.heroHighlight, fb.heroHighlight),
    heroSubtitle: str(raw.heroSubtitle, fb.heroSubtitle),
    trustPoints: fb.trustPoints.map((d, i) => (points[i]?.trim() ? points[i] : d)),
  };
}

// ─── Loader (server) ────────────────────────────────────────────────────────

export async function getStoreSettings(): Promise<StoreSettings> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "toko" } });
    return parseStoreSettings(row?.value);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function getStoreProfile(): Promise<StoreProfile> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "profil" } });
    return parseStoreProfile(row?.value);
  } catch {
    return defaultProfile();
  }
}

export async function getHomeContent(): Promise<HomeContent> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "beranda" } });
    return parseHomeContent(row?.value);
  } catch {
    return defaultHomeContent();
  }
}
