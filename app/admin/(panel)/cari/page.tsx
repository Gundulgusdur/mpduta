import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { AdminCard } from "@/components/admin/card";
import { AdminIcon } from "@/components/admin/icons";
import { toolbarSubmitCls } from "@/components/admin/toolbar";
import { cn } from "@/lib/utils";

// Pencarian membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ q?: string }>;
}

export default async function AdminCariPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();

  let products: { id: string; name: string; sku: string; isActive: boolean; basePrice: unknown }[] = [];
  let orders: {
    id: string;
    number: string;
    status: string;
    grandTotal: unknown;
    customer: { name: string; phone: string };
  }[] = [];
  let customers: { id: string; name: string; phone: string }[] = [];
  let dbError = false;

  if (q) {
    try {
      const [p, o, c] = await Promise.all([
        prisma.product.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
            ],
          },
          take: 8,
          orderBy: { name: "asc" },
          select: { id: true, name: true, sku: true, isActive: true, basePrice: true },
        }),
        prisma.order.findMany({
          where: {
            OR: [
              { number: { contains: q, mode: "insensitive" } },
              { trackingNumber: { contains: q, mode: "insensitive" } },
              { customer: { name: { contains: q, mode: "insensitive" } } },
              { customer: { phone: { contains: q.replace(/\D/g, "") || q, mode: "insensitive" } } },
            ],
          },
          take: 8,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            number: true,
            status: true,
            grandTotal: true,
            customer: { select: { name: true, phone: true } },
          },
        }),
        prisma.customer.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { phone: { contains: q.replace(/\D/g, "") || q, mode: "insensitive" } },
            ],
          },
          take: 8,
          orderBy: { updatedAt: "desc" },
          select: { id: true, name: true, phone: true },
        }),
      ]);
      products = p;
      orders = o;
      customers = c;
    } catch {
      dbError = true;
    }
  }

  const rowCls = "flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-neutral-50";

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pencarian"
        description={q ? `Hasil untuk “${q}”` : "Cari nomor pesanan, resi, nama/WA pelanggan, nama/SKU produk."}
      />

      <form
        action="/admin/cari"
        method="get"
        className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-1.5"
      >
        <AdminIcon name="search" className="ml-1.5 h-4 w-4 shrink-0 text-neutral-400" />
        <input
          name="q"
          defaultValue={q}
          autoFocus
          placeholder="Mis. DSC-20261225-0002, CUP-240, 0812…"
          aria-label="Kata kunci pencarian"
          className="h-9 w-full min-w-0 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
        />
        <button type="submit" className={cn(toolbarSubmitCls, "shrink-0")}>
          Cari
        </button>
      </form>

      {dbError ? (
        <AdminCard className="text-sm text-neutral-500">Database belum terhubung.</AdminCard>
      ) : !q ? null : (
        <div className="grid gap-4 lg:grid-cols-3">
          <AdminCard
            header={{
              title: (
                <>
                  Pesanan <span className="font-normal text-neutral-400">({orders.length})</span>
                </>
              ),
            }}
          >
            {orders.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-400">Tidak ada pesanan cocok.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {orders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/pesanan/${o.id}`} className={rowCls}>
                      <div className="min-w-0">
                        <p className="font-semibold text-neutral-900">{o.number}</p>
                        <p className="text-xs text-neutral-500">
                          {o.customer.name} · +{o.customer.phone}
                        </p>
                      </div>
                      <span className="flex items-center gap-2">
                        <OrderStatusBadge status={o.status} />
                        <span className="text-xs font-semibold text-neutral-700">
                          {formatIDR(String(o.grandTotal))}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>

          <AdminCard
            header={{
              title: (
                <>
                  Produk <span className="font-normal text-neutral-400">({products.length})</span>
                </>
              ),
            }}
          >
            {products.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-400">Tidak ada produk cocok.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {products.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/produk/${p.id}`} className={rowCls}>
                      <div className="min-w-0">
                        <p className="line-clamp-1 font-medium text-neutral-900">{p.name}</p>
                        <p className="font-mono text-[11px] text-neutral-400">{p.sku}</p>
                      </div>
                      <span className="text-right text-xs">
                        <span className="block font-semibold text-neutral-700">
                          {formatIDR(String(p.basePrice))}
                        </span>
                        <span className={p.isActive ? "text-emerald-600" : "text-neutral-400"}>
                          {p.isActive ? "Aktif" : "Tersembunyi"}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>

          <AdminCard
            header={{
              title: (
                <>
                  Pelanggan <span className="font-normal text-neutral-400">({customers.length})</span>
                </>
              ),
            }}
          >
            {customers.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-400">Tidak ada pelanggan cocok.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {customers.map((c) => (
                  <li key={c.id}>
                    <Link href={`/admin/pelanggan/${c.id}`} className={rowCls}>
                      <div className="min-w-0">
                        <p className="font-medium text-neutral-900">{c.name}</p>
                        <p className="text-xs text-neutral-500">+{c.phone}</p>
                      </div>
                      <AdminIcon name="chevron-right" className="h-4 w-4 text-neutral-300" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>
        </div>
      )}
    </div>
  );
}
