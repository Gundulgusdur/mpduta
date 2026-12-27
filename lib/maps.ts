/**
 * Helper lokasi toko & Google Maps (murni, tanpa prisma) — dipakai parser
 * profil (server), aksi simpan admin, dan tampilan storefront.
 */

export interface AddressLike {
  line1?: string;
  district?: string;
  city?: string;
  province?: string;
  postalCode?: string;
}

const isGoogleHost = (host: string): boolean =>
  host === "google.com" ||
  host.endsWith(".google.com") ||
  host === "google.co.id" ||
  host.endsWith(".google.co.id") ||
  host === "goo.gl" ||
  host.endsWith(".goo.gl");

function toUrl(raw: string): URL | null {
  let value = raw.trim();
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) {
    if (/^(www\.|maps\.)?google\./i.test(value) || /^maps\.app\.goo\.gl/i.test(value)) {
      value = `https://${value}`;
    }
  }
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!isGoogleHost(u.hostname.toLowerCase())) return null;
    return u;
  } catch {
    return null;
  }
}

/** Link Google Maps (tombol "Buka di Google Maps"). */
export function normalizeMapsLink(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || /<iframe/i.test(raw)) return "";
  const u = toUrl(raw);
  return u ? u.toString() : "";
}

/**
 * URL sematan Google Maps untuk <iframe>. Menerima URL embed langsung
 * atau kode <iframe ...> lengkap (diambil atribut src-nya).
 */
export function normalizeMapsEmbed(value: unknown): string {
  let raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  if (/<iframe/i.test(raw)) {
    const m = raw.match(/src\s*=\s*["']([^"']+)["']/i);
    if (!m) return "";
    raw = m[1].replace(/&amp;/g, "&").trim();
  }
  if (/\s/.test(raw)) return "";
  const u = toUrl(raw);
  if (!u) return "";
  const host = u.hostname.toLowerCase();
  if (!(host === "google.com" || host.endsWith(".google.com"))) return "";
  if (!u.pathname.startsWith("/maps")) return "";
  return u.toString();
}

/** Baris alamat toko yang sudah dirapikan (tanpa bagian kosong). */
export function storeAddressLines(addr?: AddressLike | null): string[] {
  if (!addr) return [];
  const lines: string[] = [];
  const line1 = (addr.line1 ?? "").trim().replace(/\s*\n\s*/g, ", ");
  if (line1) lines.push(line1);
  const region = [addr.district, addr.city]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join(", ");
  if (region) lines.push(region);
  const province = [addr.province, addr.postalCode]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join(" ");
  if (province) lines.push(province);
  return lines;
}

export function formatStoreAddress(addr?: AddressLike | null): string {
  return storeAddressLines(addr).join(", ");
}
