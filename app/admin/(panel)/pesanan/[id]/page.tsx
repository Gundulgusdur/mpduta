import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL, COMPLAINT_TYPE_LABEL } from "@/lib/format";
import { saveOrderAction } from "@/lib/admin/actions";
import { Badge } from "@/components/ui/badge";

// Detail pesanan membaca DB — blocking render.
export const instant = false;

const STATUSES = [
  "PENDING_PAYMENT",
  "AWAITING_DESIGN",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
] as const;

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminPesananDetailPage({ params }: Props) {
  const { id } = await params;

  let order:
    | (Awaited<ReturnType<typeof loadOrder>> & object)
    | null = null;

  async function loadOrder() {
    return prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: true,
        payments: { orderBy: { createdAt: "desc" } },
        complaints: true,
        voucher: true,
      },
    });
  }

  try {
    order = await loadOrder();
  } catch {
    order = null;
  }
  if (!order) notFound();

  const label = ORDER_STATUS_LABEL[order.status] ?? order.status;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-bold text-neutral-900">{order.number}</h1>
          <p className="text-xs text-neutral-400">
            {order.createdAt.toLocaleString("id-ID")} · update terakhir{" "}
            {order.updatedAt.toLocaleString("id-ID")}
          </p>
        </div>
        <Badge variant={order.status === "PENDING_PAYMENT" ? "warning" : order.status === "COMPLETED" ? "success" : "default"}>
          {label}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* Kiri: item & pembayaran */}
        <div className="space-y-4">
          <section className="rounded-sm border border-neutral-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Item Pesanan</h2>
            <ul className="divide-y divide-neutral-100 text-sm">
              {order.items.map((it) => (
                <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="font-medium text-neutral-800">{it.productName}</p>
                    <p className="text-xs text-neutral-400">
                      {it.sku}
                      {it.variantName ? ` · ${it.variantName}` : ""} · {it.qty} ×{" "}
                      {formatIDR(String(it.unitPrice))}
                    </p>
                  </div>
                  <span className="font-semibold text-shopee">{formatIDR(String(it.lineTotal))}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 space-y-1 border-t border-neutral-100 pt-3 text-sm">
              <p className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>{formatIDR(String(order.subtotal))}</span>
              </p>
              {Number(order.discountTotal) > 0 ? (
                <p className="flex justify-between text-neutral-600">
                  <span>Diskon{order.voucher ? ` (${order.voucher.code})` : ""}</span>
                  <span>-{formatIDR(String(order.discountTotal))}</span>
                </p>
              ) : null}
              <p className="flex justify-between text-neutral-600">
                <span>Ongkir</span>
                <span>{formatIDR(String(order.shippingCost))}</span>
              </p>
              <p className="flex justify-between text-neutral-600">
                <span>Biaya penanganan</span>
                <span>{formatIDR(String(order.handlingFee))}</span>
              </p>
              <p className="flex justify-between border-t border-neutral-100 pt-2 text-base font-bold text-shopee">
                <span className="text-neutral-900">Total</span>
                <span>{formatIDR(String(order.grandTotal))}</span>
              </p>
            </div>
          </section>

          {order.payments.length > 0 ? (
            <section className="rounded-sm border border-neutral-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-neutral-900">Pembayaran</h2>
              <ul className="space-y-2 text-sm">
                {order.payments.map((pay) => (
                  <li key={pay.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-neutral-600">
                      {pay.createdAt.toLocaleString("id-ID")} · {pay.method}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-neutral-800">{formatIDR(String(pay.amount))}</span>
                      <Badge variant={pay.status === "PAID" ? "success" : pay.status === "PENDING" ? "warning" : "muted"}>
                        {pay.status}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {order.complaints.length > 0 ? (
            <section className="rounded-sm border border-neutral-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-neutral-900">Komplain / Klaim</h2>
              <ul className="space-y-2 text-sm">
                {order.complaints.map((c) => (
                  <li key={c.id} className="text-neutral-600">
                    {COMPLAINT_TYPE_LABEL[c.type] ?? c.type} — {c.reason}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* Kanan: pelanggan, alamat, aksi */}
        <div className="space-y-4">
          <section className="rounded-sm border border-neutral-200 bg-white p-4 text-sm">
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Pelanggan</h2>
            <p className="font-medium text-neutral-800">{order.customer.name}</p>
            <p className="text-xs text-neutral-500">WA: +{order.customer.phone}</p>
            <div className="mt-3 border-t border-neutral-100 pt-3 text-xs leading-relaxed text-neutral-500">
              <p className="font-medium text-neutral-700">{order.recipientName}</p>
              <p>{order.addressLine}</p>
              <p>
                {[order.district, order.city, order.province, order.postalCode].filter(Boolean).join(", ")}
              </p>
              <p>Telp: {order.recipientPhone}</p>
            </div>
            {order.buyerNote ? (
              <p className="mt-3 rounded-sm bg-shopee-soft px-2.5 py-2 text-xs text-neutral-600">
                Catatan pembeli: {order.buyerNote}
              </p>
            ) : null}
          </section>

          <form action={saveOrderAction} className="space-y-3 rounded-sm border border-neutral-200 bg-white p-4">
            <input type="hidden" name="id" value={order.id} />
            <h2 className="text-sm font-semibold text-neutral-900">Perbarui Pesanan</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600" htmlFor="status">Status</label>
              <select
                id="status"
                name="status"
                defaultValue={order.status}
                className="h-9 w-full rounded-sm border border-neutral-300 bg-white px-2 text-sm outline-none focus:border-shopee"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{ORDER_STATUS_LABEL[s] ?? s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600" htmlFor="courierCode">Kode kurir</label>
              <input id="courierCode" name="courierCode" defaultValue={order.courierCode ?? ""} placeholder="jne / sicepat…" className="h-9 w-full rounded-sm border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600" htmlFor="courierService">Layanan</label>
              <input id="courierService" name="courierService" defaultValue={order.courierService ?? ""} placeholder="REG / YES…" className="h-9 w-full rounded-sm border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600" htmlFor="trackingNumber">No. resi</label>
              <input id="trackingNumber" name="trackingNumber" defaultValue={order.trackingNumber ?? ""} placeholder="…" className="h-9 w-full rounded-sm border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee" />
            </div>
            <button
              type="submit"
              className="h-10 w-full rounded-sm bg-shopee text-sm font-semibold text-white transition-colors hover:bg-shopee-dark"
            >
              Simpan Perubahan
            </button>
          </form>

          <a
            href={`https://wa.me/${order.customer.phone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-sm border border-neutral-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-neutral-700 transition-colors hover:border-success hover:text-success"
          >
            💬 Hubungi pembeli via WhatsApp
          </a>

          <Link href="/admin/pesanan" className="inline-block text-xs text-neutral-400 hover:text-shopee">
            ← Daftar pesanan
          </Link>
        </div>
      </div>
    </div>
  );
}
