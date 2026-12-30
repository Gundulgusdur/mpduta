/** Format angka ke Rupiah gaya Shopee tanpa spasi (mis. 25000 -> "Rp25.000"). */
export function formatIDR(value: number | string): string {
  const n = typeof value === "number" ? value : Number(value);
  const formatted = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    Number.isFinite(n) ? n : 0,
  );
  return `Rp${formatted}`;
}

/** Slug URL dari teks (Bahasa Indonesia friendly). */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Normalisasi URL gambar GitHub ke format raw (byte gambar) yang bisa
 * dirender <img>:
 * github.com/<user>/<repo>/blob/<branch>/<path> →
 * raw.githubusercontent.com/<user>/<repo>/<branch>/<path>
 *
 * URL address-bar `/blob/` adalah halaman HTML viewer — gagal dirender
 * sebagai gambar. Variant `/raw/` ikut dinormalkan (redirect ke host raw).
 * Path aplikasi (`/images/...`), URL host lain, dan URL kosong lolos apa adanya.
 */
export function normalizeImageUrl(raw: string): string {
  const url = raw.trim();
  if (!url) return url;
  const m = /^https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/i.exec(url);
  if (m) {
    const [, user, repo, path] = m;
    return `https://raw.githubusercontent.com/${user}/${repo}/${path}`;
  }
  return url;
}

/** Nomor pesanan: DSC-YYYYMMDD-NNNN (Duta Sablon Cup). */
export function makeOrderNumber(seq: number, date: Date = new Date()): string {
  const ymd = date.toISOString().slice(0, 10).replace(/-/g, "");
  return `DSC-${ymd}-${String(seq).padStart(4, "0")}`;
}

/** Tautan wa.me dengan pesan prefill. */
export function waLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Label status pesanan untuk tampilan. */
export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Belum Bayar",
  AWAITING_DESIGN: "Menunggu Konfirmasi Desain",
  IN_PRODUCTION: "Diproses",
  SHIPPED: "Dikirim",
  DELIVERED: "Tiba — Masa Klaim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
  REFUNDED: "Dana Kembali",
};

export const COMPLAINT_TYPE_LABEL: Record<string, string> = {
  ITEM_DAMAGED: "Rusak",
  ITEM_MISSING: "Kurang",
  WRONG_ITEM: "Salah Kirim",
  NOT_AS_DESCRIBED: "Tidak Sesuai",
  NOT_ARRIVED: "Belum Sampai",
};

/** Label metode pembayaran untuk tampilan admin & laporan. */
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  qris: "QRIS",
  bank_transfer: "Virtual Account",
  virtual_account: "Virtual Account",
  transfer_manual: "Transfer Bank (manual)",
  midtrans_snap: "Midtrans Snap",
  gopay: "GoPay",
  ovo: "OVO",
  dana: "Dana",
  shopeepay: "ShopeePay",
  linkaja: "LinkAja",
  cstore: "Gerai (Alfamart/Indomaret)",
  credit_card: "Kartu Kredit/Debit",
  credit_card_debit: "Kartu Kredit/Debit",
};

export function paymentMethodLabel(method: string | null | undefined): string {
  if (!method) return "—";
  return PAYMENT_METHOD_LABEL[method] ?? method.replace(/_/g, " ");
}

/**
 * Normalisasi nomor WhatsApp ke format 62… (0… dan 8… → 62…).
 * Dipakai checkout, pencocokan voucher terikat nomor, dan lacak pesanan.
 */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d.length >= 9 && d.length <= 15 ? d : null;
}
