import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { midtransConfig, snapAuthHeader } from "@/lib/midtrans";

/**
 * POST /api/payment/snap — buat transaksi Midtrans Snap untuk pesanan.
 * Body: { number: "DSC-20261225-0001" }
 * Return: { ok, redirectUrl } — client diarahkan ke halaman bayar Snap.
 * Idempotent: pembayaran PENDING yang sudah punya snap token dipakai ulang.
 */
export async function POST(req: Request) {
  const { serverKey, configured, snapUrl } = midtransConfig();
  if (!configured) {
    return NextResponse.json(
      { ok: false, error: "Pembayaran online belum aktif — konfirmasi pembayaran via WhatsApp." },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => null)) as { number?: string } | null;
  const number = body?.number?.trim();
  if (!number) return NextResponse.json({ ok: false, error: "Nomor pesanan wajib." }, { status: 400 });

  const order = await prisma.order.findUnique({
    where: { number },
    include: { items: true, payments: true, customer: { select: { name: true, phone: true } } },
  });
  if (!order) return NextResponse.json({ ok: false, error: "Pesanan tidak ditemukan." }, { status: 404 });
  if (order.status !== "PENDING_PAYMENT") {
    return NextResponse.json({ ok: false, error: "Pesanan ini tidak menunggu pembayaran." }, { status: 409 });
  }
  if (order.paymentExpiredAt && order.paymentExpiredAt.getTime() < Date.now()) {
    return NextResponse.json({ ok: false, error: "Batas waktu pembayaran sudah lewat." }, { status: 409 });
  }

  // Pakai ulang transaksi PENDING bila ada (idempotent)
  const pending = order.payments.find((p) => p.status === "PENDING" && p.gatewayRef);
  if (pending?.gatewayRef?.startsWith("snap-")) {
    const token = pending.gatewayRef.slice("snap-".length);
    return NextResponse.json({
      ok: true,
      redirectUrl: `${snapUrl.startsWith("https://app.midtrans") ? "https://app.midtrans.com/snap/v2/vtweb/" : "https://app.sandbox.midtrans.com/snap/v2/vtweb/"}/${token}`,
    });
  }

  const grossAmount = Math.round(Number(order.grandTotal));
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "";

  const payload = {
    transaction_details: {
      order_id: order.number,
      gross_amount: grossAmount,
    },
    item_details: [
      ...order.items.map((it) => ({
        id: it.sku,
        price: Math.round(Number(it.unitPrice)),
        quantity: it.qty,
        name: `${it.productName}${it.variantName ? ` - ${it.variantName}` : ""}`.slice(0, 50),
      })),
      {
        id: "HANDLING",
        price: Math.round(Number(order.handlingFee)),
        quantity: 1,
        name: "Biaya Penanganan",
      },
    ],
    customer_details: {
      first_name: order.recipientName || order.customer.name,
      phone: order.customer.phone,
    },
    expiry: { unit: "hours", duration: 24 },
    callbacks: { finish: `${baseUrl}/pesanan/sukses?no=${encodeURIComponent(order.number)}` },
  };

  try {
    const res = await fetch(snapUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: snapAuthHeader(serverKey),
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { token?: string; redirect_url?: string; error_messages?: string[] };
    if (!res.ok || !json.redirect_url) {
      return NextResponse.json(
        { ok: false, error: json.error_messages?.join(", ") ?? "Gagal membuat transaksi Midtrans." },
        { status: 502 },
      );
    }

    // Catat pembayaran PENDING
    const existingPending = order.payments.find((p) => p.status === "PENDING");
    if (existingPending) {
      await prisma.payment.update({
        where: { id: existingPending.id },
        data: { gatewayRef: `snap-${json.token}`, method: "midtrans_snap", amount: grossAmount, raw: payload as object },
      });
    } else {
      await prisma.payment.create({
        data: {
          orderId: order.id,
          method: "midtrans_snap",
          gatewayRef: `snap-${json.token}`,
          amount: grossAmount,
          status: "PENDING",
        },
      });
    }

    return NextResponse.json({ ok: true, redirectUrl: json.redirect_url });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Gagal menghubungi Midtrans." },
      { status: 502 },
    );
  }
}
