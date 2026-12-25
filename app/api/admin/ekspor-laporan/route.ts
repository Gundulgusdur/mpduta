import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin/auth";

/** Ekspor CSV laporan produk terjual per periode (untuk dicocokkan dengan ERP). */
export async function GET(req: Request) {
  if (!(await isAdmin())) {
    return new Response("Tidak diizinkan — login admin diperlukan", { status: 401 });
  }
  const sp = new URL(req.url).searchParams;
  const dari = sp.get("dari") ? new Date(`${sp.get("dari")}T00:00:00`) : new Date();
  const sampaiRaw = sp.get("sampai") ? new Date(`${sp.get("sampai")}T23:59:59.999`) : new Date();

  const paidWhere: Prisma.OrderWhereInput = {
    status: { in: ["AWAITING_DESIGN", "IN_PRODUCTION", "SHIPPED", "DELIVERED", "COMPLETED"] },
    createdAt: { gte: dari, lte: sampaiRaw },
  };

  type Row = Prisma.OrderItemGetPayload<{
    include: { order: { select: { number: true; createdAt: true } } };
  }>;
  let rows: Row[] = [];
  try {
    rows = await prisma.orderItem.findMany({
      where: { order: paidWhere },
      orderBy: { order: { createdAt: "desc" } },
      include: { order: { select: { number: true, createdAt: true } } },
      take: 5000,
    });
  } catch {
    rows = [];
  }

  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    "nomor_pesanan",
    "tanggal",
    "sku",
    "produk",
    "varian",
    "qty",
    "harga_satuan",
    "tier_min_qty",
    "line_total",
    "pre_order",
  ].join(",");
  const lines = rows.map((r) =>
    [
      r.order.number,
      r.order.createdAt.toISOString(),
      r.sku,
      r.productName,
      r.variantName ?? "",
      r.qty,
      Number(r.unitPrice),
      r.tierMinQty ?? "",
      Number(r.lineTotal),
      r.isPreOrder ? "ya" : "tidak",
    ]
      .map(esc)
      .join(","),
  );

  return new Response("\uFEFF" + [header, ...lines].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-produk-${dari.toISOString().slice(0, 10)}_${sampaiRaw.toISOString().slice(0, 10)}.csv"`,
    },
  });
}
