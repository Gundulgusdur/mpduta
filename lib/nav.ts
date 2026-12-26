/**
 * Navigasi (header desktop & bottom nav mobile) dan footer — tipe, default,
 * pilihan ikon, dan parser murni (tanpa prisma) supaya bisa dipakai komponen
 * client MAUPUN halaman admin.
 */

export type NavLink = { label: string; href: string };

export type BottomNavItem = NavLink & { hash: string; icon: string };

// ─── Default (sama dengan tampilan lama sebelum dikelola admin) ─────────────

export const DEFAULT_NAV_LINKS: NavLink[] = [
  { label: "Kategori", href: "/#kategori" },
  { label: "Flash Sale", href: "/#flash-sale" },
  { label: "Semua Produk", href: "/#produk" },
  { label: "Keranjang", href: "/keranjang" },
  { label: "Cek Pesanan", href: "/pesanan" },
];

export const DEFAULT_BOTTOM_NAV: BottomNavItem[] = [
  { label: "Beranda", href: "/", hash: "", icon: "home" },
  { label: "Produk", href: "/", hash: "#produk", icon: "box" },
  { label: "Kategori", href: "/", hash: "#kategori", icon: "category" },
  { label: "Pesanan", href: "/pesanan", hash: "", icon: "orders" },
];

export const DEFAULT_FOOTER_LAYANAN: NavLink[] = [
  { label: "Cek Status Pesanan", href: "/pesanan" },
  { label: "Garansi Retur 3×24 Jam", href: "/#produk" },
  { label: "Cara Pesan & Desain", href: "/#produk" },
];

/** href kosong = teks biasa (bukan link). */
export const DEFAULT_FOOTER_TENTANG: NavLink[] = [
  { label: "Katalog Produk", href: "/" },
  { label: "Pre-order & lead time jelas di tiap produk", href: "" },
];

export const DEFAULT_FOOTER_PAYMENTS: string[] = ["QRIS", "Virtual Account", "E-Wallet", "Midtrans"];

export const DEFAULT_COPYRIGHT =
  "© {tahun} {toko}. Desain/logo disepakati via WhatsApp setelah pesanan masuk.";

// ─── Ikon bottom nav ────────────────────────────────────────────────────────

export const BOTTOM_NAV_ICON_OPTIONS: { value: string; label: string }[] = [
  { value: "home", label: "Rumah" },
  { value: "box", label: "Kotak (produk)" },
  { value: "category", label: "Kategori" },
  { value: "orders", label: "Pesanan" },
  { value: "chat", label: "Chat / WhatsApp" },
  { value: "truck", label: "Kurir / ongkir" },
  { value: "wallet", label: "Dompet / bayar" },
  { value: "users", label: "Pelanggan" },
  { value: "store", label: "Toko" },
  { value: "voucher", label: "Voucher" },
  { value: "star", label: "Bintang / promo" },
  { value: "image", label: "Foto" },
];

// ─── Parser ─────────────────────────────────────────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const txt = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function parseNavLinks(
  value: unknown,
  defaults: NavLink[],
  max = 8,
  allowEmptyHref = false,
): NavLink[] {
  if (!Array.isArray(value)) return defaults;
  const out: NavLink[] = [];
  for (const item of value) {
    if (!isObj(item)) continue;
    const label = txt(item.label);
    const href = txt(item.href);
    if (!label || (!href && !allowEmptyHref)) continue;
    out.push({ label, href });
    if (out.length >= max) break;
  }
  return out;
}

export function parseBottomNav(value: unknown, defaults: BottomNavItem[], max = 5): BottomNavItem[] {
  if (!Array.isArray(value)) return defaults;
  const out: BottomNavItem[] = [];
  for (const item of value) {
    if (!isObj(item)) continue;
    const label = txt(item.label);
    if (!label) continue;
    out.push({
      label,
      href: txt(item.href) || "/",
      hash: txt(item.hash),
      icon: txt(item.icon),
    });
    if (out.length >= max) break;
  }
  return out;
}

/** Ganti token {tahun} & {toko} pada teks copyright. */
export function renderCopyright(template: string, toko: string): string {
  return template
    .replaceAll("{tahun}", String(new Date().getFullYear()))
    .replaceAll("{toko}", toko.trim() || "Duta Sablon Cup");
}
