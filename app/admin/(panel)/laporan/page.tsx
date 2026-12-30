import { io } from "next/cache";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL, paymentMethodLabel } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { StatCard } from "@/components/admin/stat-card";
import { AdminCard } from "@/components/admin/card";
import { AdminButtonLink } from "@/components/admin/button-link";
import { AdminProgressList } from "@/components/admin/progress-list";
import { toolbarCls, toolbarSubmitCls } from "@/components/admin/toolbar";
import { fieldSelectCls } from "@/components/admin/form-fields";
import { cn } from "@/lib/utils";

// Laporan membaca agregat DB — blocking render.
export const instant = false;

const PAID_STATUSES = [
  "AWAITING_DESIGN",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
] as const;

interface Props {
  searchParams: Promise<{ periode?: string; dari?: string; sampai?: string }>;
}

const PERIODES = [
  { key: "7", label: "7 hari" },
  { key: "30", label: "30 hari" },
  { key: "90", label: "90 hari" },
  { key: "custom", label: "Kustom" },
] as const;

function dayStart(raw: string | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(`${raw}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
function dayEnd(raw: string | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(`${raw}T23:59:59.999`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default async function AdminLaporanPage({ searchParams }: Props) {
  await io();
  const sp = await searchParams;
  const periode = PERIODES.some((p) => p.key === sp.periode) ? (sp.periode ?? "30") : "30";

  const now = new Date();
  let start: Date;
  let end: Date | null = null;
  if (periode === "custom") {
    start = dayStart(sp.dari) ?? new Date(now.getTime() - 29 * 86400000);
    end = dayEnd(sp.sampai);
  } else {
    const days = Number(periode);
    start = new Date(now.getTime() - (days - 1) * 86400000);
    start.setHours(0, 0, 0, 0);
  }
  const rangeEnd = end ?? new Date();

  const where = { createdAt: { gte: start, lte: rangeEnd } };
  const paidWhere = { ...where, status: { in: [...PAID_STATUSES] } };

  let revenue = 0;
  let orderCount = 0;
  let paidCount = 0;
  let itemsSold = 0;
  let topProducts: { name: string; qty: number; revenue: number }[] = [];
  let payMethods: { method: string; count: number; amount: number }[] = [];
  let statusRows: { status: string; count: number }[] = [];
  let couriers: { courier: string; count: number }[] = [];
  let dbError = false;

  try {
    const [agg, countAgg, itemAgg, top, pays, statuses, orders] = await Promise.all([
      prisma.order.aggregate({ _sum: { grandTotal: true }, where: paidWhere }),
      prisma.order.aggregate({ _count: { _all: true }, where }),
      prisma.orderItem.aggregate({
        _sum: { qty: true },
        where: { order: paidWhere },
      }),
      prisma.orderItem.groupBy({
        by: ["productName"],
        where: { order: paidWhere },
        _sum: { qty: true, lineTotal: true },
        orderBy: { _sum: { lineTotal: "desc" } },
        take: 15,
      }),
      prisma.payment.groupBy({
        by: ["method"],
        where: { order: paidWhere, status: { in: ["PAID", "PARTIALLY_REFUNDED"] } },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.order.groupBy({ by: ["status"], where, _count: { _all: true } }),
      prisma.order.findMany({
        where: { ...paidWhere, courierCode: { not: null } },
        select: { courierCode: true },
      }),
    ]);

    revenue = Number(agg._sum.grandTotal ?? 0);
    orderCount = countAgg._count._all;
    paidCount = statuses.reduce(
      (s, r) => s + ((PAID_STATUSES as readonly string[]).includes(r.status) ? r._count._all : 0),
      0,
    );
    itemsSold = itemAgg._sum.qty ?? 0;
    topProducts = top.map((t) => ({
      name: t.productName,
      qty: t._sum?.qty ?? 0,
      revenue: Number(t._sum?.lineTotal ?? 0),
    }));
    payMethods = pays
      .map((p) => ({
        method: p.method,
        count: p._count?._all ?? 0,
        amount: Number(p._sum?.amount ?? 0),
      }))
      .sort((a, b) => b.amount - a.amount);
    statusRows = statuses
      .map((s) => ({ status: s.status, count: s._count._all }))
      .sort((a, b) => b.count - a.count);
    const courierMap = new Map<string, number>();
    for (const o of orders) {
      const key = (o.courierCode ?? "tanpa kurir").toUpperCase();
      courierMap.set(key, (courierMap.get(key) ?? 0) + 1);
    }
    couriers = [...courierMap.entries()]
      .map(([courier, count]) => ({ courier, count }))
      .sort((a, b) => b.count - a.count);
  } catch {
    dbError = true;
  }

  const avg = paidCount > 0 ? revenue / paidCount : 0;
  const maxTop = Math.max(1, ...topProducts.map((t) => t.revenue));
  const maxStatus = Math.max(1, ...statusRows.map((s) => s.count));

  const exportHref = (() => {
    const params = new URLSearchParams();
    params.set("dari", start.toISOString().slice(0, 10));
    params.set("sampai", rangeEnd.toISOString().slice(0, 10));
    return `/api/admin/ekspor-laporan?${params.toString()}`;
  })();

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Laporan"
        description={`Periode ${start.toLocaleDateString("id-ID", { dateStyle: "medium" })} – ${rangeEnd.toLocaleDateString("id-ID", { dateStyle: "medium" })}`}
        actions={
          <AdminButtonLink href={exportHref} icon="download">
            Ekspor CSV
          </AdminButtonLink>
        }
      />

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — laporan belum bisa dihitung.</AdminBanner>
      ) : null}

      <form className={toolbarCls}>
        {PERIODES.map((p) => (
          <Link
            key={p.key}
            href={p.key === "custom" ? "/admin/laporan?periode=custom" : `/admin/laporan?periode=${p.key}`}
            className={cn(
              "inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition-colors",
              periode === p.key
                ? "bg-ink text-white"
                : "border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300",
            )}
          >
            {p.label}
          </Link>
        ))}
        {periode === "custom" ? (
          <>
            <label className="flex items-center gap-1.5 text-xs text-neutral-500">
              Dari
              <input type="date" name="dari" defaultValue={sp.dari ?? ""} className={fieldSelectCls} />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-neutral-500">
              s.d.
              <input type="date" name="sampai" defaultValue={sp.sampai ?? ""} className={fieldSelectCls} />
            </label>
            <button type="submit" className={toolbarSubmitCls}>
              Terapkan
            </button>
          </>
        ) : null}
      </form>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Omzet periode ini"
          value={formatIDR(revenue)}
          sub={`${paidCount} pesanan dibayar`}
          icon="wallet"
          tone="shopee"
        />
        <StatCard
          label="Jumlah pesanan"
          value={orderCount}
          sub={`${paidCount} dibayar · ${orderCount - paidCount} lain-lain`}
          icon="orders"
          href="/admin/pesanan"
        />
        <StatCard
          label="Rata-rata pesanan"
          value={formatIDR(avg)}
          sub="omzet ÷ pesanan dibayar"
          icon="report"
          tone="success"
        />
        <StatCard
          label="Item terjual"
          value={itemsSold}
          sub="pcs (pesanan dibayar)"
          icon="box"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {/* Produk terlaris */}
        <AdminCard header={{ title: "Produk Terlaris", description: "Berdasarkan omzet periode ini" }}>
          {topProducts.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-400">Belum ada penjualan.</p>
          ) : (
            <AdminProgressList
              items={topProducts.map((t) => ({
                key: t.name,
                label: t.name,
                value: formatIDR(t.revenue),
                ratio: t.revenue / maxTop,
                footnote: `${t.qty} pcs`,
              }))}
            />
          )}
        </AdminCard>

        {/* Metode pembayaran & status */}
        <div className="space-y-4">
          <AdminCard header={{ title: "Metode Pembayaran" }}>
            {payMethods.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-400">Belum ada pembayaran masuk.</p>
            ) : (
              <ul className="divide-y divide-neutral-100 text-[13px]">
                {payMethods.map((p) => (
                  <li key={p.method} className="flex items-center justify-between gap-2 py-2">
                    <span className="text-neutral-700">{paymentMethodLabel(p.method)}</span>
                    <span className="text-right">
                      <span className="block font-semibold text-neutral-900">{formatIDR(p.amount)}</span>
                      <span className="text-[11px] text-neutral-400">{p.count} transaksi</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>

          <AdminCard header={{ title: "Sebaran Status Pesanan" }}>
            {statusRows.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-400">Belum ada pesanan.</p>
            ) : (
              <AdminProgressList
                items={statusRows.map((s) => ({
                  key: s.status,
                  label: ORDER_STATUS_LABEL[s.status] ?? s.status,
                  value: s.count,
                  ratio: s.count / maxStatus,
                }))}
                barClassName="bg-neutral-400"
              />
            )}
          </AdminCard>
        </div>
      </div>

      {couriers.length > 0 ? (
        <AdminCard header={{ title: "Kurir Terpakai", description: "Pesanan yang sudah diisi kurir/resi" }}>
          <div className="flex flex-wrap gap-2">
            {couriers.map((c) => (
              <span
                key={c.courier}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs text-neutral-700"
              >
                {c.courier}
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">
                  {c.count}
                </span>
              </span>
            ))}
          </div>
        </AdminCard>
      ) : null}
    </div>
  );
}
