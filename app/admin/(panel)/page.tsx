import { io } from "next/cache";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { AdminBanner } from "@/components/admin/banner";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { AdminIcon } from "@/components/admin/icons";
import { AdminCard } from "@/components/admin/card";
import { AdminButtonLink } from "@/components/admin/button-link";
import { AdminBarChart } from "@/components/admin/bar-chart";

// Dashboard membaca agregat DB — blocking render.
export const instant = false;

const PAID_STATUSES = [
  "AWAITING_DESIGN",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
] as const;

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtDateTime(d: Date): string {
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

interface DashboardData {
  revenueToday: number;
  paidToday: number;
  revenue30: number;
  paid30: number;
  ordersToday: number;
  byStatus: Record<string, number>;
  productsActive: number;
  productsInactive: number;
  notReady: number;
  lowStock: number;
  outOfStock: number;
  openComplaints: number;
  series: { key: string; label: string; total: number }[];
  topItems: { name: string; qty: number; revenue: number }[];
  recentOrders: {
    id: string;
    number: string;
    status: string;
    grandTotal: unknown;
    createdAt: Date;
    customer: { name: string; phone: string };
  }[];
  lowStockItems: { id: string; name: string; sku: string; stock: number }[];
}

function emptyData(): DashboardData {
  return {
    revenueToday: 0,
    paidToday: 0,
    revenue30: 0,
    paid30: 0,
    ordersToday: 0,
    byStatus: {},
    productsActive: 0,
    productsInactive: 0,
    notReady: 0,
    lowStock: 0,
    outOfStock: 0,
    openComplaints: 0,
    series: [],
    topItems: [],
    recentOrders: [],
    lowStockItems: [],
  };
}

export default async function AdminDashboard() {
  await io();
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const start14 = new Date(todayStart.getTime() - 13 * 24 * 60 * 60 * 1000);
  const start30 = new Date(todayStart.getTime() - 29 * 24 * 60 * 60 * 1000);

  let data = emptyData();
  let dbError = false;

  try {
    const [
      todayAgg,
      monthAgg,
      ordersToday,
      statusGroups,
      productsActive,
      productsInactive,
      notReady,
      lowStock,
      outOfStock,
      openComplaints,
      revenueRows,
      topItems,
      recentOrders,
      lowStockItems,
    ] = await Promise.all([
      prisma.order.aggregate({
        _sum: { grandTotal: true },
        _count: { _all: true },
        where: { status: { in: [...PAID_STATUSES] }, createdAt: { gte: todayStart } },
      }),
      prisma.order.aggregate({
        _sum: { grandTotal: true },
        _count: { _all: true },
        where: { status: { in: [...PAID_STATUSES] }, createdAt: { gte: start30 } },
      }),
      prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.count({ where: { isActive: false } }),
      prisma.product.count({ where: { isActive: false, basePrice: { lte: 0 } } }),
      prisma.product.count({ where: { isActive: true, stock: { gt: 0, lte: 5 } } }),
      prisma.product.count({ where: { isActive: true, stock: { lte: 0 } } }),
      prisma.complaint.count({ where: { status: { in: ["OPEN", "INFO_REQUESTED"] } } }),
      prisma.order.findMany({
        where: { status: { in: [...PAID_STATUSES] }, createdAt: { gte: start14 } },
        select: { createdAt: true, grandTotal: true },
      }),
      prisma.orderItem.groupBy({
        by: ["productName"],
        where: {
          order: { status: { in: [...PAID_STATUSES] }, createdAt: { gte: start30 } },
        },
        _sum: { qty: true, lineTotal: true },
        orderBy: { _sum: { lineTotal: "desc" } },
        take: 5,
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          number: true,
          status: true,
          grandTotal: true,
          createdAt: true,
          customer: { select: { name: true, phone: true } },
        },
      }),
      prisma.product.findMany({
        where: { isActive: true, stock: { lte: 5 } },
        orderBy: { stock: "asc" },
        take: 5,
        select: { id: true, name: true, sku: true, stock: true },
      }),
    ]);

    const buckets = new Map<string, number>();
    const meta = new Map<string, string>();
    for (let i = 0; i < 14; i++) {
      const d = new Date(start14.getTime() + i * 24 * 60 * 60 * 1000);
      const k = dayKey(d);
      buckets.set(k, 0);
      meta.set(k, `${d.getDate()}/${d.getMonth() + 1}`);
    }
    for (const row of revenueRows) {
      const k = dayKey(row.createdAt);
      if (buckets.has(k)) {
        buckets.set(k, (buckets.get(k) ?? 0) + Number(row.grandTotal));
      }
    }

    data = {
      revenueToday: Number(todayAgg._sum.grandTotal ?? 0),
      paidToday: todayAgg._count._all,
      revenue30: Number(monthAgg._sum.grandTotal ?? 0),
      paid30: monthAgg._count._all,
      ordersToday,
      byStatus: Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all])),
      productsActive,
      productsInactive,
      notReady,
      lowStock,
      outOfStock,
      openComplaints,
      series: [...buckets.entries()].map(([key, total]) => ({
        key,
        label: meta.get(key) ?? key,
        total,
      })),
      topItems: topItems.map((t) => ({
        name: t.productName,
        qty: t._sum.qty ?? 0,
        revenue: Number(t._sum.lineTotal ?? 0),
      })),
      recentOrders,
      lowStockItems,
    };
  } catch {
    dbError = true;
  }

  const awaitingDesign = data.byStatus.AWAITING_DESIGN ?? 0;
  const inProduction = data.byStatus.IN_PRODUCTION ?? 0;
  const pendingPayment = data.byStatus.PENDING_PAYMENT ?? 0;
  const shipped = data.byStatus.SHIPPED ?? 0;
  const delivered = data.byStatus.DELIVERED ?? 0;
  const toProcess = awaitingDesign + inProduction;
  const total14 = data.series.reduce((s, d) => s + d.total, 0);

  const todayLabel = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const tasks = [
    { label: "Menunggu konfirmasi desain", count: awaitingDesign },
    { label: "Sedang diproduksi", count: inProduction },
    { label: "Dikirim (pantau resi)", count: shipped },
    { label: "Tiba — masa klaim 3×24 jam", count: delivered },
    { label: "Belum bayar (batas 24 jam)", count: pendingPayment },
  ];

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Ringkasan Toko"
        description={`Data per ${todayLabel}`}
        actions={
          <>
            <AdminButtonLink href="/admin/pesanan" icon="orders">
              Lihat Pesanan
            </AdminButtonLink>
            <AdminButtonLink href="/admin/produk" variant="primary" icon="box">
              Kelola Produk
            </AdminButtonLink>
          </>
        }
      />

      {dbError ? (
        <AdminBanner tone="warning">
          Database belum terhubung — jalankan{" "}
          <code className="rounded bg-amber-100 px-1">npm run db:push</code> lalu{" "}
          <code className="rounded bg-amber-100 px-1">npm run db:seed</code>, atau impor katalog.
        </AdminBanner>
      ) : null}

      {/* Kartu statistik */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Omzet hari ini"
          value={dbError ? "—" : formatIDR(data.revenueToday)}
          sub={`${data.paidToday} pesanan dibayar`}
          icon="wallet"
          tone="shopee"
        />
        <StatCard
          label="Omzet 30 hari"
          value={dbError ? "—" : formatIDR(data.revenue30)}
          sub={`${data.paid30} pesanan dibayar (tanpa batal/refund)`}
          icon="report"
          tone="success"
        />
        <StatCard
          label="Pesanan hari ini"
          value={dbError ? "—" : data.ordersToday}
          sub={`${pendingPayment} menunggu pembayaran`}
          icon="orders"
          href="/admin/pesanan"
        />
        <StatCard
          label="Perlu diproses"
          value={dbError ? "—" : toProcess}
          sub={`${awaitingDesign} menunggu desain · ${inProduction} produksi`}
          icon="clock"
          tone={toProcess > 0 ? "warning" : "default"}
          href="/admin/pesanan"
        />
        <StatCard
          label="Produk aktif"
          value={dbError ? "—" : data.productsActive}
          sub={`${data.productsInactive} produk tersembunyi`}
          icon="box"
          href="/admin/produk"
        />
        <StatCard
          label="Belum siap tayang"
          value={dbError ? "—" : data.notReady}
          sub="tanpa harga · tersembunyi dari toko"
          icon="image"
          tone={data.notReady > 0 ? "warning" : "default"}
          href="/admin/produk?status=nonaktif"
        />
        <StatCard
          label="Stok menipis"
          value={dbError ? "—" : data.lowStock}
          sub={`${data.outOfStock} produk habis`}
          icon="alert"
          tone={data.lowStock + data.outOfStock > 0 ? "danger" : "default"}
          href="/admin/produk"
        />
        <StatCard
          label="Klaim & komplain terbuka"
          value={dbError ? "—" : data.openComplaints}
          sub="perlu ditindaklanjuti"
          icon="complaints"
          tone={data.openComplaints > 0 ? "danger" : "default"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        {/* Kolom kiri */}
        <div className="space-y-4">
          {/* Grafik penjualan 14 hari */}
          <AdminCard
            header={{
              title: "Penjualan 14 Hari Terakhir",
              description: "Pesanan dibayar s.d. selesai",
              actions: (
                <p className="text-right">
                  <span className="block text-[11px] text-neutral-400">Total 14 hari</span>
                  <span className="text-base font-bold tracking-tight text-neutral-900">
                    {formatIDR(total14)}
                  </span>
                </p>
              ),
            }}
          >
            <AdminBarChart
              series={data.series.map((d) => ({ id: d.key, label: d.label, total: d.total }))}
              formatValue={formatIDR}
              emptyText="Belum ada data penjualan."
            />
          </AdminCard>

          {/* Pesanan terbaru */}
          <AdminCard
            header={{
              title: "Pesanan Terbaru",
              description: "6 pesanan terakhir masuk",
              actions: (
                <Link
                  href="/admin/pesanan"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-shopee hover:underline"
                >
                  Semua pesanan
                  <AdminIcon name="chevron-right" className="h-3.5 w-3.5" />
                </Link>
              ),
            }}
            padded={false}
          >
            {data.recentOrders.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-400">Belum ada pesanan.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {data.recentOrders.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/admin/pesanan/${o.id}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-neutral-50 sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-neutral-900">{o.number}</p>
                        <p className="truncate text-xs text-neutral-500">
                          {o.customer.name} · {fmtDateTime(o.createdAt)}
                        </p>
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
          </AdminCard>
        </div>

        {/* Kolom kanan */}
        <div className="space-y-4">
          {/* Tugas pesanan */}
          <AdminCard header={{ title: "Tugas Pesanan" }}>
            <ul className="divide-y divide-neutral-100">
              {tasks.map((t) => (
                <li key={t.label}>
                  <Link
                    href="/admin/pesanan"
                    className="flex items-center justify-between gap-2 py-2.5 text-[13px] text-neutral-600 transition-colors hover:text-neutral-900"
                  >
                    {t.label}
                    <span
                      className={cn(
                        "min-w-6 rounded-full px-2 py-0.5 text-center text-[11px] font-bold leading-none",
                        t.count > 0 ? "bg-shopee-light text-shopee" : "bg-neutral-100 text-neutral-400",
                      )}
                    >
                      {t.count}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </AdminCard>

          {/* Produk terlaris */}
          <AdminCard header={{ title: "Produk Terlaris", description: "30 hari terakhir" }}>
            {data.topItems.length === 0 ? (
              <p className="py-5 text-sm text-neutral-400">Belum ada penjualan.</p>
            ) : (
              <ol className="space-y-2.5">
                {data.topItems.map((t, i) => (
                  <li key={t.name} className="flex items-start gap-2.5 text-[13px]">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-[11px] font-bold text-neutral-500">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-neutral-800">{t.name}</p>
                      <p className="text-[11px] text-neutral-400">{t.qty} pcs terjual</p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-neutral-700">
                      {formatIDR(t.revenue)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </AdminCard>

          {/* Stok menipis */}
          <AdminCard
            header={{
              title: "Stok Menipis",
              actions: (
                <Link
                  href="/admin/produk"
                  className="text-xs font-medium text-neutral-400 hover:text-shopee"
                >
                  Kelola
                </Link>
              ),
            }}
          >
            {data.lowStockItems.length === 0 ? (
              <p className="py-4 text-sm text-neutral-400">Semua stok produk aktif aman.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {data.lowStockItems.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-[13px]">
                    <Link href={`/admin/produk/${p.id}`} className="min-w-0 hover:text-shopee">
                      <p className="line-clamp-1 text-neutral-800">{p.name}</p>
                      <p className="font-mono text-[10px] text-neutral-400">{p.sku}</p>
                    </Link>
                    <span
                      className={cn(
                        "shrink-0 text-xs font-bold",
                        p.stock <= 0 ? "text-red-500" : "text-amber-600",
                      )}
                    >
                      {p.stock <= 0 ? "Habis" : `${p.stock} pcs`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
