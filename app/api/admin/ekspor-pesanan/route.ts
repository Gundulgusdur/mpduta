import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ORDER_STATUS_LABEL } from "@/lib/format";
import { isAdmin } from "@/lib/admin/auth";

type OrderRow = Prisma.OrderGetPayload<{
  include: {
    customer: { select: { name: true; phone: true } };
    items: { select: { sku: true; variantName: true; qty: true } };
  };
}>;

/** Ekspor CSV daftar pesanan (mengikuti filter halaman). */
export async function GET(req: Request) {
  if (!(await isAdmin())) {
    return new NextResponse("Tidak diizinkan — login admin diperlukan", { status: 401 });
  }
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status") ?? "";
  const q = (sp.get("q") ?? "").trim();
  const dari = sp.get("dari");
  const sampai = sp.get("sampai");

  let rows: OrderRow[] = [];

  try {
    rows = await prisma.order.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(q
          ? {
              OR: [
                { number: { contains: q, mode: "insensitive" } },
                { trackingNumber: { contains: q, mode: "insensitive" } },
                { recipientPhone: { contains: q.replace(/\D/g, "") || q } },
                { customer: { name: { contains: q, mode: "insensitive" } } },
                { customer: { phone: { contains: q.replace(/\D/g, "") || q } } },
              ],
            }
          : {}),
        ...(dari || sampai
          ? {
              createdAt: {
                ...(dari ? { gte: new Date(`${dari}T00:00:00`) } : {}),
                ...(sampai ? { lte: new Date(`${sampai}T23:59:59.999`) } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { name: true, phone: true } },
        items: { select: { sku: true, variantName: true, qty: true } },
      },
    });
  } catch {
    rows = [];
  }

  const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    "Nomor",
    "Tanggal",
    "Status",
    "Pelanggan",
    "WA",
    "Penerima",
    "Kota",
    "Kurir",
    "Resi",
    "Item",
    "Subtotal",
    "Ongkir",
    "Penanganan",
    "Diskon",
    "Total",
  ].join(";");

  const body = rows
    .map((r) =>
      [
        r.number,
        r.createdAt.toISOString(),
        ORDER_STATUS_LABEL[r.status] ?? r.status,
        r.customer.name,
        r.customer.phone,
        r.recipientName,
        r.city,
        r.courierCode ?? "",
        r.trackingNumber ?? "",
        r.items.map((i) => `${i.sku}${i.variantName ? ` (${i.variantName})` : ""} x${i.qty}`).join(", "),
        String(Number(r.subtotal)),
        String(Number(r.shippingCost)),
        String(Number(r.handlingFee)),
        String(Number(r.discountTotal)),
        String(Number(r.grandTotal)),
      ]
        .map((v) => (v.includes(";") || v.includes('"') ? esc(v) : v))
        .join(";"),
    )
    .join("\n");

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(`\uFEFF${header}\n${body}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pesanan-dsc-${stamp}.csv"`,
    },
  });
}
