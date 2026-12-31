import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanupAuthSecurityRows } from "@/lib/admin/auth";

/**
 * GET /api/cron — dipicu Vercel Cron (lihat vercel.json, tiap jam).
 * 1. Batalkan pesanan PENDING_PAYMENT yang lewat batas 24 jam.
 * 2. Selesaikan otomatis pesanan DELIVERED yang masa klaim 3x24 jamnya habis.
 * Aman: header `x-cron-secret` / `Authorization: Bearer` / query `?secret=` = CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = new URL(req.url);
  const provided =
    req.headers.get("x-cron-secret") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    url.searchParams.get("secret");

  if (secret && provided !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();

  const expired = await prisma.order.findMany({
    where: { status: "PENDING_PAYMENT", paymentExpiredAt: { lt: now } },
    select: { id: true },
  });
  for (const o of expired) {
    await prisma.order.update({ where: { id: o.id }, data: { status: "CANCELLED", cancelledAt: now } });
    await prisma.payment.updateMany({
      where: { orderId: o.id, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
  }

  const claimElapsed = await prisma.order.findMany({
    where: { status: "DELIVERED", claimDeadlineAt: { lt: now } },
    select: { id: true },
  });
  for (const o of claimElapsed) {
    await prisma.order.update({ where: { id: o.id }, data: { status: "COMPLETED", completedAt: now } });
  }

  // Bersihkan baris rate limit & log login lama (tidak wajib berhasil).
  try {
    await cleanupAuthSecurityRows();
  } catch {
    // abaikan
  }

  return NextResponse.json({
    ok: true,
    at: now.toISOString(),
    cancelled: expired.length,
    completed: claimElapsed.length,
  });
}
