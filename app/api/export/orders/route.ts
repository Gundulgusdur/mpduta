import { prisma } from "@/lib/prisma";
import { ORDER_STATUS_LABEL } from "@/lib/format";
import { isAdmin } from "@/lib/admin/auth";

function esc(value: unknown): string {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * GET /api/export/orders — CSV pesanan untuk diproses ERP (PRD F-14/F-19).
 * Satu baris per item pesanan; SKU + tier menjadi join key dengan ERP.
 * Wajib sesi admin (cookie login).
 */
export async function GET() {
  if (!(await isAdmin())) {
    return new Response("Tidak diizinkan — login admin diperlukan", { status: 401 });
  }
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: { items: true, customer: true },
  });

  const header = [
    "order_number",
    "status",
    "created_at",
    "customer_name",
    "customer_phone",
    "recipient",
    "address",
    "courier_service",
    "tracking_number",
    "sku",
    "variant",
    "product_name",
    "qty",
    "unit_price",
    "line_total",
    "tier_min_qty",
    "is_pre_order",
    "lead_time_days",
  ];

  const lines: string[] = [header.join(",")];
  for (const o of orders) {
    const address = [
      o.recipientPhone,
      o.addressLine,
      o.district,
      o.city,
      o.province,
      o.postalCode,
    ]
      .filter(Boolean)
      .join(", ");
    for (const it of o.items) {
      lines.push(
        [
          o.number,
          ORDER_STATUS_LABEL[o.status] ?? o.status,
          o.createdAt.toISOString(),
          o.customer.name,
          o.customer.phone,
          o.recipientName,
          address,
          o.courierService ?? "",
          o.trackingNumber ?? "",
          it.sku,
          it.variantName ?? "",
          it.productName,
          it.qty,
          Number(it.unitPrice),
          Number(it.lineTotal),
          it.tierMinQty ?? "",
          it.isPreOrder ? "ya" : "tidak",
          it.leadTimeDays ?? "",
        ]
          .map(esc)
          .join(","),
      );
    }
  }

  return new Response("\uFEFF" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pesanan-${Date.now()}.csv"`,
    },
  });
}
