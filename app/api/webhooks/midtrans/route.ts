import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { midtransConfig, orderNumberFromGatewayId, verifyMidtransSignature } from "@/lib/midtrans";

/**
 * POST /api/webhooks/midtrans — notifikasi status pembayaran Midtrans (HTTP Notification).
 * - Verifikasi signature_key = sha512(order_id + status_code + gross_amount + serverKey).
 * - Idempotent: hanya bereaksi jika status pembayaran/order berubah.
 * - settlement/capture  → Payment PAID + order ke AWAITING_DESIGN (item kustom) / IN_PRODUCTION.
 * - pending             → biarkan (cron mengelola kedaluwarsa 24 jam).
 * - deny/cancel/expire  → Payment FAILED/EXPIRED + order CANCELLED bila masih Belum Bayar.
 * - refund              → Payment REFUNDED + order REFUNDED.
 */

interface WebhookPayload {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  transaction_id?: string;
  payment_type?: string;
}

export async function POST(req: Request) {
  const { configured } = midtransConfig();
  if (!configured) {
    return NextResponse.json({ ok: false, message: "Midtrans belum dikonfigurasi" }, { status: 503 });
  }

  const payload = (await req.json().catch(() => null)) as WebhookPayload | null;
  if (
    !payload?.order_id ||
    !payload?.transaction_status ||
    !payload?.status_code ||
    !payload?.gross_amount
  ) {
    return NextResponse.json({ ok: false, message: "payload tidak dikenal" }, { status: 400 });
  }

  // Kunci verifikasi: hanya Midtrans asli yang bisa menandatangani notifikasi.
  if (!verifyMidtransSignature({
    order_id: payload.order_id,
    status_code: payload.status_code,
    gross_amount: payload.gross_amount,
    signature_key: payload.signature_key,
  })) {
    return NextResponse.json({ ok: false, message: "signature tidak valid" }, { status: 403 });
  }

  const number = orderNumberFromGatewayId(payload.order_id);
  const order = await prisma.order.findUnique({
    where: { number },
    include: { payments: true, items: true },
  });
  if (!order) {
    return NextResponse.json({ ok: false, message: `order ${number} tidak ditemukan` }, { status: 404 });
  }

  const status = String(payload.transaction_status); // capture | settlement | pending | deny | expire | cancel | refund | partial_refund
  const now = new Date();
  const payment = order.payments.find((p) => p.status !== "REFUNDED") ?? order.payments[0];
  const fraudAccept = payload.fraud_status === undefined || payload.fraud_status === "accept";

  if (status === "settlement" || status === "capture") {
    if (!fraudAccept) return NextResponse.json({ ok: true, message: "menunggu fraud review" });
    const amount = Math.round(Number(payload.gross_amount) || Number(order.grandTotal));
    if (payment) {
      if (payment.status !== "PAID") {
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: "PAID",
            paidAt: now,
            settledAt: status === "settlement" ? now : null,
            gatewayRef: payload.transaction_id ?? payment.gatewayRef,
            method: payload.payment_type ?? payment.method,
            raw: payload as object,
          },
        });
      }
    } else {
      // Order dibuat sebelum sprint pembayaran — buat record Payment dari notifikasi.
      await prisma.payment.create({
        data: {
          orderId: order.id,
          method: payload.payment_type ?? "midtrans",
          gatewayRef: payload.transaction_id ?? null,
          amount,
          status: "PAID",
          paidAt: now,
          settledAt: status === "settlement" ? now : null,
          raw: payload as object,
        },
      });
    }
    // Item kustom/pre-order masuk antrean konfirmasi desain via WA
    const needsDesign = order.items.some((i) => i.isPreOrder);
    if (order.status === "PENDING_PAYMENT") {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: needsDesign ? "AWAITING_DESIGN" : "IN_PRODUCTION" },
      });
      revalidatePath("/admin/pesanan");
      revalidatePath("/pesanan");
    }
  } else if (status === "deny" || status === "cancel" || status === "expire") {
    if (payment && payment.status === "PENDING") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: status === "deny" ? "FAILED" : "EXPIRED", raw: payload as object },
      });
    }
    if (order.status === "PENDING_PAYMENT") {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED", cancelledAt: now },
      });
      revalidatePath("/admin/pesanan");
      revalidatePath("/pesanan");
    }
  } else if (status === "refund" || status === "partial_refund") {
    if (payment && payment.status === "PAID") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: status === "refund" ? "REFUNDED" : "PARTIALLY_REFUNDED",
          refundedAt: now,
          raw: payload as object,
        },
      });
      if (status === "refund") {
        await prisma.order.update({ where: { id: order.id }, data: { status: "REFUNDED" } });
      }
      revalidatePath("/admin/pesanan");
      revalidatePath("/pesanan");
    }
  }
  // status "pending" — biarkan; cron mengelola kedaluwarsa 24 jam.

  return NextResponse.json({ ok: true });
}
