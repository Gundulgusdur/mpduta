/** Tipe bersama untuk pembuatan pesanan (dipakai server action & client). */

export interface CreateOrderItemInput {
  slug: string;
  variantId: string | null;
  qty: number;
}

export interface CreateOrderInput {
  items: CreateOrderItemInput[];
  recipientName: string;
  recipientPhone: string;
  addressLine: string;
  district?: string;
  city: string;
  province?: string;
  postalCode?: string;
  buyerNote?: string;
  /** Kode layanan pengiriman yang dipilih pembeli (kosong = layanan aktif pertama). */
  shippingCode?: string;
  /** Kode voucher yang dipakai pembeli (kosong = tanpa voucher). */
  voucherCode?: string;
}

export interface CreateOrderResult {
  ok: boolean;
  number?: string;
  error?: string;
}

export interface TransferResult {
  ok: boolean;
  message?: string;
  error?: string;
}
