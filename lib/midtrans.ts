import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Integrasi Midtrans Snap (QRIS / Virtual Account / e-wallet).
 * Server key dari env MIDTRANS_SERVER_KEY; sandbox/produksi via MIDTRANS_IS_PRODUCTION.
 */

export interface MidtransConfig {
  serverKey: string;
  isProduction: boolean;
  configured: boolean;
  snapUrl: string;
}

export function midtransConfig(): MidtransConfig {
  const serverKey = process.env.MIDTRANS_SERVER_KEY ?? "";
  const isProduction = (process.env.MIDTRANS_IS_PRODUCTION ?? "false") === "true";
  return {
    serverKey,
    isProduction,
    configured: serverKey.length > 0,
    snapUrl: isProduction
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions",
  };
}

/**
 * Mode pembayaran untuk pelanggan asli:
 * - "live"    : production key aktif (pendaftaran Midtrans disetujui) — pembayaran online utama.
 * - "sandbox" : key terisi tapi mode sandbox — tersedia untuk uji coba, belum untuk produksi.
 * - "off"     : belum ada key — transfer bank 0% menjadi jalur pembayaran utama.
 */
export type MidtransMode = "live" | "sandbox" | "off";

export function midtransMode(): MidtransMode {
  const { configured, isProduction } = midtransConfig();
  if (!configured) return "off";
  return isProduction ? "live" : "sandbox";
}

/** signature_key = sha512(order_id + status_code + gross_amount + serverKey) */
export function verifyMidtransSignature(payload: {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key?: string;
}): boolean {
  const { serverKey } = midtransConfig();
  if (!serverKey || !payload.signature_key) return false;
  const expected = createHash("sha512")
    .update(`${payload.order_id}${payload.status_code}${payload.gross_amount}${serverKey}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(payload.signature_key);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Nomor pesanan dari order_id Midtrans (buang suffix retry seperti "-r1"). */
export function orderNumberFromGatewayId(orderId: string): string {
  const parts = orderId.split("-");
  return parts.slice(0, 4).join("-");
}

export function snapAuthHeader(serverKey: string): string {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}
