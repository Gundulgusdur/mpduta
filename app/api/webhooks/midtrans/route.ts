import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/**
 * POST /api/webhooks/midtrans — notifikasi status pembayaran.
 * Idempotent: hanya bereaksi jika status pembayaran/order berubah.
 * Payload Midtrans Core API: { order_id, transaction_status, transaction_id, ... }
 * TODO (sprint 3): verifikasi signature key + simpan raw payload.
 */
export async function POST(req: Request) {
  const payload = (await req.json().catch(() => null)) as {
    order_id?: string;
    transaction_status?: string;
    transaction_id?: string;
  } | null;

  if (!payload?.order_id || !payload?.transaction_status) {
    return NextResponse.json({ ok: false, message: "payload tidak dikenal" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { number: payload.order_id },
    include: { payments: true, items: true },
  });
  if (!order) {
    return NextResponse.json({ ok: false, message: `order ${payload.order_id} tidak ditemukan` }, { status: 404 });
  }

  const status = String(payload.transaction_status); // capture | settlement | pending | deny | expire | cancel
  const payment = order.payments[0];
  const now = new Date();

  if (status === "settlement" || status === "capture") {
    if (payment && payment.status !== "PAID") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          paidAt: now,
          settledAt: status === "settlement" ? now : null,
          gatewayRef: payload.transaction_id ?? payment.gatewayRef,
          raw: payload,
        },
      });
      // Item kustom/pre-order masuk antrean konfirmasi desain via WA
      const needsDesign = order.items.some((i) => i.isPreOrder);
      await prisma.order.update({
        where: { id: order.id },
        data: { status: needsDesign ? "AWAITING_DESIGN" : "IN_PRODUCTION" },
      });
    }
  } else if (status === "expire" || status === "cancel" || status === "deny") {
    if (payment && payment.status === "PENDING") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: status === "deny" ? "FAILED" : "EXPIRED", raw: payload },
      });
    }
    if (order.status === "PENDING_PAYMENT") {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED", cancelledAt: now },
      });
    }
  }
  // status "pending" — biarkan, cron akan manage kedaluwarsa 24 jam.

  return NextResponse.json({ ok: true });
}
