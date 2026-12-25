import { io } from "next/cache";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL, paymentMethodLabel } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { StatCard } from "@/components/admin/stat-card";
import { AdminIcon } from "@/components/admin/icons";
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

  const selectCls =
    "h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm text-neutral-700 outline-none focus:border-shopee";

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Laporan"
        description={`Periode ${start.toLocaleDateString("id-ID", { dateStyle: "medium" })} – ${rangeEnd.toLocaleDateString("id-ID", { dateStyle: "medium" })}`}
        actions={
          <Link
            href={exportHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300 hover:text-neutral-900"
          >
            <AdminIcon name="download" className="h-4 w-4" />
            Ekspor CSV
          </Link>
        }
      />

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — laporan belum bisa dihitung.</AdminBanner>
      ) : null}

      <form className="flex flex-wrap items-center gap-2">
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
              <input type="date" name="dari" defaultValue={sp.dari ?? ""} className={selectCls} />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-neutral-500">
              s.d.
              <input type="date" name="sampai" defaultValue={sp.sampai ?? ""} className={selectCls} />
            </label>
            <button
              type="submit"
              className="h-9 rounded-lg bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
            >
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
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Produk Terlaris</h2>
          <p className="text-xs text-neutral-400">Berdasarkan omzet periode ini</p>
          {topProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-400">Belum ada penjualan.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {topProducts.map((t) => (
                <li key={t.name} className="text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="line-clamp-1 text-neutral-800">{t.name}</span>
                    <span className="shrink-0 font-semibold text-neutral-900">
                      {formatIDR(t.revenue)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
                      <span
                        className="block h-full rounded-full bg-shopee"
                        style={{ width: `${Math.max(3, (t.revenue / maxTop) * 100)}%` }}
                      />
                    </span>
                    <span className="w-16 shrink-0 text-right text-[11px] text-neutral-400">
                      {t.qty} pcs
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Metode pembayaran & status */}
        <section className="space-y-4">
          <div className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-neutral-900">Metode Pembayaran</h2>
            {payMethods.length === 0 ? (
              <p className="py-6 text-center text-sm text-neutral-400">Belum ada pembayaran masuk.</p>
            ) : (
              <ul className="mt-3 divide-y divide-neutral-100 text-[13px]">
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
          </div>

          <div className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-neutral-900">Sebaran Status Pesanan</h2>
            {statusRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-neutral-400">Belum ada pesanan.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {statusRows.map((s) => (
                  <li key={s.status} className="text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-neutral-700">{ORDER_STATUS_LABEL[s.status] ?? s.status}</span>
                      <span className="font-semibold text-neutral-900">{s.count}</span>
                    </div>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-neutral-100">
                      <span
                        className="block h-full rounded-full bg-neutral-400"
                        style={{ width: `${Math.max(3, (s.count / maxStatus) * 100)}%` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {couriers.length > 0 ? (
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Kurir Terpakai</h2>
          <p className="text-xs text-neutral-400">Pesanan yang sudah diisi kurir/resi</p>
          <div className="mt-3 flex flex-wrap gap-2">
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
        </section>
      ) : null}
    </div>
  );
}
