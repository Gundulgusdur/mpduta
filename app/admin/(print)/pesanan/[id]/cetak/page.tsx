import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL } from "@/lib/format";
import { getStoreProfile } from "@/lib/admin/settings";
import { PrintButton } from "@/components/admin/print-button";

// Faktur membaca DB — blocking render.
export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminCetakFakturPage({ params }: Props) {
  const { id } = await params;

  let order: Awaited<ReturnType<typeof loadOrder>> | null = null;
  const profile = await getStoreProfile();

  async function loadOrder() {
    return prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: true,
        payments: { where: { status: "PAID" }, orderBy: { paidAt: "asc" } },
        voucher: true,
        shippingMethod: true,
      },
    });
  }

  try {
    order = await loadOrder();
  } catch {
    order = null;
  }
  if (!order) notFound();

  const addr = [
    profile.address.line1,
    profile.address.district,
    profile.address.city,
    profile.address.province,
    profile.address.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  const kirim =
    order.shippingMethod?.name ??
    ([order.courierCode?.toUpperCase(), order.courierService].filter(Boolean).join(" — ") ||
      "Diatur admin");

  return (
    <div className="mx-auto max-w-[820px] p-6 text-[13px] leading-relaxed text-neutral-800 sm:p-10">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff; }
          @page { margin: 14mm; }
        }
      `}</style>

      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2">
        <PrintButton label="Cetak / Simpan PDF" />
        <a href={`/admin/pesanan/${order.id}`} className="text-xs font-medium text-neutral-500 hover:text-shopee">
          ← Kembali ke detail pesanan
        </a>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <p className="text-base font-bold tracking-tight text-neutral-900">{profile.name}</p>
          <p className="text-[11px] uppercase tracking-wider text-neutral-400">{profile.tagline}</p>
          {addr ? <p className="mt-1 text-[11px] text-neutral-500">{addr}</p> : null}
          {profile.whatsapp ? (
            <p className="text-[11px] text-neutral-500">WA: {profile.whatsapp}</p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Faktur</p>
          <p className="font-mono text-sm font-bold text-neutral-900">{order.number}</p>
          <p className="text-[11px] text-neutral-500">
            {order.createdAt.toLocaleDateString("id-ID", { dateStyle: "long" })}
          </p>
          <p className="text-[11px] text-neutral-500">{ORDER_STATUS_LABEL[order.status] ?? order.status}</p>
        </div>
      </header>

      <section className="mt-5 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Ditagihkan kepada</p>
          <p className="mt-1 font-medium text-neutral-900">{order.recipientName}</p>
          <p className="text-[12px] text-neutral-600">{order.addressLine}</p>
          <p className="text-[12px] text-neutral-600">
            {[order.district, order.city, order.province, order.postalCode].filter(Boolean).join(", ")}
          </p>
          <p className="text-[12px] text-neutral-600">Telp: {order.recipientPhone}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Pengiriman</p>
          <p className="mt-1 text-[12px] text-neutral-600">{kirim}</p>
          {order.trackingNumber ? (
            <p className="text-[12px] text-neutral-600">Resi: {order.trackingNumber}</p>
          ) : null}
          {order.buyerNote ? (
            <p className="mt-2 text-[12px] text-neutral-600">Catatan: {order.buyerNote}</p>
          ) : null}
        </div>
      </section>

      <table className="mt-6 w-full border-collapse text-[12px]">
        <thead>
          <tr className="border-b border-neutral-300 text-left text-[10px] uppercase tracking-wider text-neutral-400">
            <th className="py-2 font-semibold">Item</th>
            <th className="py-2 font-semibold">SKU</th>
            <th className="py-2 text-right font-semibold">Qty</th>
            <th className="py-2 text-right font-semibold">Harga</th>
            <th className="py-2 text-right font-semibold">Jumlah</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((it) => (
            <tr key={it.id} className="border-b border-neutral-100 align-top">
              <td className="py-2 pr-2">
                {it.productName}
                {it.variantName ? (
                  <span className="block text-[11px] text-neutral-500">{it.variantName}</span>
                ) : null}
                {it.isPreOrder ? (
                  <span className="block text-[10px] text-amber-600">
                    Pre-order{it.leadTimeDays ? ` · ${it.leadTimeDays} hari` : ""}
                  </span>
                ) : null}
              </td>
              <td className="py-2 pr-2 font-mono text-[11px] text-neutral-500">{it.sku}</td>
              <td className="py-2 text-right">{it.qty}</td>
              <td className="py-2 text-right">{formatIDR(String(it.unitPrice))}</td>
              <td className="py-2 text-right font-medium">{formatIDR(String(it.lineTotal))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ml-auto mt-4 max-w-72 space-y-1 text-[12px]">
        <p className="flex justify-between">
          <span className="text-neutral-500">Subtotal</span>
          <span>{formatIDR(String(order.subtotal))}</span>
        </p>
        {Number(order.discountTotal) > 0 ? (
          <p className="flex justify-between">
            <span className="text-neutral-500">Diskon {order.voucher ? `(${order.voucher.code})` : ""}</span>
            <span>-{formatIDR(String(order.discountTotal))}</span>
          </p>
        ) : null}
        <p className="flex justify-between">
          <span className="text-neutral-500">Ongkir</span>
          <span>{formatIDR(String(order.shippingCost))}</span>
        </p>
        <p className="flex justify-between">
          <span className="text-neutral-500">Biaya penanganan</span>
          <span>{formatIDR(String(order.handlingFee))}</span>
        </p>
        <p className="mt-1 flex justify-between border-t border-neutral-300 pt-1.5 text-[14px] font-bold text-neutral-900">
          <span>Total</span>
          <span>{formatIDR(String(order.grandTotal))}</span>
        </p>
      </div>

      {order.payments.length > 0 ? (
        <section className="mt-6 border-t border-neutral-200 pt-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Pembayaran</p>
          <ul className="mt-1 space-y-0.5 text-[12px] text-neutral-600">
            {order.payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-4">
                <span>
                  {p.method} · {p.paidAt ? p.paidAt.toLocaleDateString("id-ID") : order.createdAt.toLocaleDateString("id-ID")}
                </span>
                <span>{formatIDR(String(p.amount))}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="mt-8 border-t border-neutral-200 pt-3 text-[11px] text-neutral-500">
        <p>
          Terima kasih sudah order di <strong className="text-neutral-700">{profile.name}</strong>.
          Garansi retur 3×24 jam setelah paket diterima — kabari via WhatsApp bila ada yang kurang/rusak.
        </p>
        {profile.hours ? <p className="mt-0.5">Jam operasional: {profile.hours}</p> : null}
      </footer>
    </div>
  );
}
