import { prisma } from "@/lib/prisma";
import {
  DEFAULT_FLASH_SALE,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_STEPS,
  DEFAULT_TESTIMONIALS,
  DEFAULT_TRUST_STRIP,
  parseFlashSale,
  parseObjectList,
  parseSections,
  parseStringList,
  type FlashSaleSettings,
  type HomeSection,
  type StepItem,
  type TestimonialItem,
  type TrustStripItem,
} from "@/lib/home-sections";
import {
  DEFAULT_BOTTOM_NAV,
  DEFAULT_COPYRIGHT,
  DEFAULT_FOOTER_LAYANAN,
  DEFAULT_FOOTER_PAYMENTS,
  DEFAULT_FOOTER_TENTANG,
  DEFAULT_NAV_LINKS,
  parseBottomNav,
  parseNavLinks,
  type BottomNavItem,
  type NavLink,
} from "@/lib/nav";
import { normalizeMapsEmbed, normalizeMapsLink } from "@/lib/maps";

/**
 * Pengaturan toko tersimpan di tabel SiteSetting (key → JSON):
 * - "toko"    : biaya penanganan, loyalitas, pengiriman, pembayaran
 * - "profil"  : identitas & alamat toko (dipakai storefront, faktur, label)
 * - "beranda" : konten hero, section beranda, flash sale, strip keunggulan,
 *               cara pesan, testimoni
 * - "tampilan" : navigasi header/bottom nav & isi footer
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
  /** Link Google Maps toko (tombol "Buka di Google Maps"). */
  mapsUrl: string;
  /** URL sematan Google Maps untuk peta di beranda. */
  mapsEmbedUrl: string;
}

export function defaultProfile(): StoreProfile {
  return {
    name: process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup",
    tagline: "CUP & PACKAGING CUSTOM",
    description:
      "Sablon cup plastik & packaging custom — harga grosir transparan, desain disepakati via WhatsApp setelah pesanan masuk.",
    logoUrl: "/logo.png",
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
    mapsUrl: "",
    mapsEmbedUrl: "",
  };
}

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);

/** URL logo valid untuk <img>: path lokal atau http(s), bukan link "view" Google Drive. */
export function usableLogoUrl(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  if (raw.startsWith("/")) return raw;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    if (u.hostname.toLowerCase() === "drive.google.com") return "";
    return raw;
  } catch {
    return "";
  }
}

export function parseStoreProfile(value: unknown): StoreProfile {
  const fb = defaultProfile();
  const raw = isObj(value) ? value : {};
  const addr = isObj(raw.address) ? raw.address : {};
  return {
    name: str(raw.name, "").trim() || fb.name,
    tagline: str(raw.tagline, fb.tagline),
    description: str(raw.description, fb.description),
    logoUrl: usableLogoUrl(str(raw.logoUrl, "")) || fb.logoUrl,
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
    mapsUrl: normalizeMapsLink(str(raw.mapsUrl, "")),
    mapsEmbedUrl: normalizeMapsEmbed(str(raw.mapsEmbedUrl, "")),
  };
}

// ─── Konten beranda "beranda" ───────────────────────────────────────────────

export interface HomeContent {
  heroBadge: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  /** Poin keunggulan kecil di bawah hero (maks. 6). */
  trustPoints: string[];
  /** Visibilitas & urutan section beranda. */
  sections: HomeSection[];
  /** Strip keunggulan (ikon + judul + deskripsi, maks. 6). */
  trustStrip: TrustStripItem[];
  /** Langkah "Cara Pesan" (maks. 6). */
  steps: StepItem[];
  /** Testimoni pelanggan (maks. 6). */
  testimonials: TestimonialItem[];
  flashSale: FlashSaleSettings;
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
    sections: DEFAULT_HOME_SECTIONS,
    trustStrip: DEFAULT_TRUST_STRIP,
    steps: DEFAULT_STEPS,
    testimonials: DEFAULT_TESTIMONIALS,
    flashSale: DEFAULT_FLASH_SALE,
  };
}

export function parseHomeContent(value: unknown): HomeContent {
  const fb = defaultHomeContent();
  const raw = isObj(value) ? value : {};
  return {
    heroBadge: str(raw.heroBadge, fb.heroBadge),
    heroTitle: str(raw.heroTitle, fb.heroTitle),
    heroHighlight: str(raw.heroHighlight, fb.heroHighlight),
    heroSubtitle: str(raw.heroSubtitle, fb.heroSubtitle),
    trustPoints: parseStringList(raw.trustPoints, fb.trustPoints),
    sections: parseSections(raw.sections),
    trustStrip: parseObjectList(raw.trustStrip, fb.trustStrip, ["icon", "title", "desc"]),
    steps: parseObjectList(raw.steps, fb.steps, ["title", "desc"]),
    testimonials: parseObjectList(raw.testimonials, fb.testimonials, ["quote", "name", "role"]),
    flashSale: parseFlashSale(raw.flashSale),
  };
}

// ─── Tampilan situs "tampilan" ──────────────────────────────────────────────

export interface SiteDisplay {
  /** Nav horizontal di header (desktop). */
  navLinks: NavLink[];
  /** Bottom navigation (mobile). */
  bottomNav: BottomNavItem[];
  /** Link kolom "Layanan Pelanggan" di footer. */
  footerLayanan: NavLink[];
  /** Link/teks kolom "Tentang Kami" di footer (href kosong = teks biasa). */
  footerTentang: NavLink[];
  /** Chip metode pembayaran di footer. */
  footerPayments: string[];
  /** Teks copyright — mendukung token {tahun} & {toko}. */
  copyright: string;
}

export function defaultSiteDisplay(): SiteDisplay {
  return {
    navLinks: DEFAULT_NAV_LINKS,
    bottomNav: DEFAULT_BOTTOM_NAV,
    footerLayanan: DEFAULT_FOOTER_LAYANAN,
    footerTentang: DEFAULT_FOOTER_TENTANG,
    footerPayments: DEFAULT_FOOTER_PAYMENTS,
    copyright: DEFAULT_COPYRIGHT,
  };
}

export function parseSiteDisplay(value: unknown): SiteDisplay {
  const fb = defaultSiteDisplay();
  const raw = isObj(value) ? value : {};
  return {
    navLinks: parseNavLinks(raw.navLinks, fb.navLinks),
    bottomNav: parseBottomNav(raw.bottomNav, fb.bottomNav),
    footerLayanan: parseNavLinks(raw.footerLayanan, fb.footerLayanan),
    footerTentang: parseNavLinks(raw.footerTentang, fb.footerTentang, 8, true),
    footerPayments: parseStringList(raw.footerPayments, fb.footerPayments, 12),
    copyright:
      typeof raw.copyright === "string" && raw.copyright.trim()
        ? raw.copyright.trim()
        : fb.copyright,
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

export async function getSiteDisplay(): Promise<SiteDisplay> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "tampilan" } });
    return parseSiteDisplay(row?.value);
  } catch {
    return defaultSiteDisplay();
  }
}
