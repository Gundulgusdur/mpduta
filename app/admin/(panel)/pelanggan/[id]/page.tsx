import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatIDR, waLink } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { AdminIcon } from "@/components/admin/icons";
import { Badge } from "@/components/ui/badge";

// Detail pelanggan membaca DB — blocking render.
export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
}

function fmt(d: Date): string {
  return d.toLocaleDateString("id-ID", { dateStyle: "medium" });
}

export default async function AdminPelangganDetailPage({ params }: Props) {
  const { id } = await params;

  let customer:
    | (Awaited<ReturnType<typeof loadCustomer>> & object)
    | null = null;

  async function loadCustomer() {
    return prisma.customer.findUnique({
      where: { id },
      include: {
        addresses: { orderBy: { isDefault: "desc" } },
        orders: {
          orderBy: { createdAt: "desc" },
          include: {
            items: { select: { productName: true, variantName: true, qty: true } },
            voucher: { select: { code: true } },
          },
        },
        reviews: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
  }

  try {
    customer = await loadCustomer();
  } catch {
    customer = null;
  }
  if (!customer) notFound();

  const spend = customer.orders.reduce((s, o) => s + Number(o.grandTotal), 0);
  const paidOrders = customer.orders.filter(
    (o) => !["PENDING_PAYMENT", "CANCELLED", "REFUNDED"].includes(o.status),
  );
  const lastOrder = customer.orders[0] ?? null;

  const section = "rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5";

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={customer.name}
        description={`+${customer.phone}${customer.email ? ` · ${customer.email}` : ""} · bergabung ${fmt(customer.createdAt)}`}
        back={{ href: "/admin/pelanggan", label: "Daftar pelanggan" }}
        actions={
          <a
            href={waLink(customer.phone, `Halo ${customer.name} 👋`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <AdminIcon name="chat" className="h-4 w-4" />
            Chat WhatsApp
          </a>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className={section}>
          <p className="text-xs text-neutral-500">Total order</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-neutral-900">
            {customer.orders.length}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-400">{paidOrders.length} pesanan dibayar</p>
        </div>
        <div className={section}>
          <p className="text-xs text-neutral-500">Total belanja</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-neutral-900">{formatIDR(spend)}</p>
          <p className="mt-0.5 text-[11px] text-neutral-400">
            {lastOrder ? `Order terakhir ${fmt(lastOrder.createdAt)}` : "Belum ada order"}
          </p>
        </div>
        <div className={section}>
          <p className="text-xs text-neutral-500">Alamat tersimpan</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-neutral-900">
            {customer.addresses.length}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-400">
            {customer.addresses.find((a) => a.isDefault) ? "Ada alamat utama" : "Tanpa alamat utama"}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-xl border border-neutral-200/80 bg-white">
            <div className="border-b border-neutral-100 px-4 py-3.5">
              <h2 className="text-sm font-semibold text-neutral-900">Riwayat Pesanan</h2>
              <p className="text-xs text-neutral-400">{customer.orders.length} pesanan</p>
            </div>
            {customer.orders.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-400">Belum ada pesanan.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {customer.orders.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/admin/pesanan/${o.id}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-neutral-50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[13px] font-semibold text-neutral-900">{o.number}</p>
                        <p className="truncate text-xs text-neutral-500">
                          {fmt(o.createdAt)} ·{" "}
                          {o.items
                            .map((i) => `${i.qty}× ${i.productName}${i.variantName ? ` (${i.variantName})` : ""}`)
                            .join(", ") || "—"}
                        </p>
                        {o.voucher ? (
                          <p className="text-[11px] text-shopee">Pakai voucher {o.voucher.code}</p>
                        ) : null}
                      </div>
                      <OrderStatusBadge status={o.status} />
                      <span className="w-24 text-right text-sm font-bold text-neutral-900">
                        {formatIDR(String(o.grandTotal))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {customer.reviews.length > 0 ? (
            <section className={section}>
              <h2 className="mb-3 text-sm font-semibold text-neutral-900">Ulasan</h2>
              <ul className="space-y-2.5">
                {customer.reviews.map((r) => (
                  <li key={r.id} className="rounded-lg bg-neutral-50 px-3 py-2 text-xs">
                    <p className="font-semibold text-amber-500">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                    {r.body ? <p className="mt-1 leading-relaxed text-neutral-600">{r.body}</p> : null}
                    <p className="mt-1 text-[10px] text-neutral-400">{fmt(r.createdAt)}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="space-y-4">
          <section className={section}>
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Alamat Tersimpan</h2>
            {customer.addresses.length === 0 ? (
              <p className="rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-400">
                Belum ada alamat — alamat pesanan tetap tercatat di masing-masing pesanan.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {customer.addresses.map((a) => (
                  <li key={a.id} className="rounded-lg border border-neutral-200/80 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-neutral-800">{a.recipient}</p>
                      {a.isDefault ? <Badge variant="info">Utama</Badge> : null}
                    </div>
                    <p className="mt-1 leading-relaxed text-neutral-600">
                      {a.line1}
                      <br />
                      {[a.district, a.city, a.province, a.postalCode].filter(Boolean).join(", ")}
                    </p>
                    <p className="mt-1 text-neutral-400">Telp: {a.phone}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={section}>
            <h2 className="mb-1 text-sm font-semibold text-neutral-900">Voucher Pelanggan</h2>
            <p className="mb-3 text-[11px] text-neutral-400">
              Voucher loyalitas terikat nomor WA ini.
            </p>
            <ul className="space-y-1.5 text-xs">
              {customer.orders.some((o) => o.voucher) ? (
                customer.orders
                  .filter((o) => o.voucher)
                  .slice(0, 6)
                  .map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-2 rounded-lg bg-shopee-light px-2.5 py-1.5">
                      <span className="font-mono font-semibold text-shopee">{o.voucher!.code}</span>
                      <span className="text-neutral-500">{fmt(o.createdAt)}</span>
                    </li>
                  ))
              ) : (
                <li className="rounded-lg bg-neutral-50 px-3 py-2 text-neutral-400">
                  Belum pernah memakai voucher.
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
