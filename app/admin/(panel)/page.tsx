import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Dashboard membaca agregat DB — blocking render.
export const instant = false;

export default async function AdminDashboard() {
  let stats = {
    products: 0,
    productsActive: 0,
    productsInactive: 0,
    variants: 0,
    ordersTotal: 0,
    ordersPending: 0,
    ordersCompleted: 0,
    lastImport: null as null | {
      filename: string;
      importedAt: Date;
      createdCount: number;
      updatedCount: number;
      errorCount: number;
    },
  };
  let lowStock: { id: string; sku: string; name: string; stock: number }[] = [];
  let dbError = false;

  try {
    const [
      products,
      productsActive,
      variants,
      ordersTotal,
      ordersPending,
      ordersCompleted,
      lastImport,
      low,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.productVariant.count(),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING_PAYMENT" } }),
      prisma.order.count({ where: { status: "COMPLETED" } }),
      prisma.stockImport.findFirst({ orderBy: { importedAt: "desc" } }),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { stock: "asc" },
        take: 6,
        select: { id: true, sku: true, name: true, stock: true },
      }),
    ]);
    stats = {
      products,
      productsActive,
      productsInactive: products - productsActive,
      variants,
      ordersTotal,
      ordersPending,
      ordersCompleted,
      lastImport,
    };
    lowStock = low;
  } catch {
    dbError = true;
  }

  const cards = [
    { label: "Produk", value: stats.products, sub: `${stats.productsActive} aktif`, href: "/admin/produk" },
    { label: "Menunggu harga", value: stats.productsInactive, sub: "tersembunyi dari toko", href: "/admin/produk?status=nonaktif" },
    { label: "Total pesanan", value: stats.ordersTotal, sub: `${stats.ordersCompleted} selesai`, href: "/admin/pesanan" },
    { label: "Belum bayar", value: stats.ordersPending, sub: "batas 24 jam", href: "/admin/pesanan" },
  ];

  return (
    <div className="space-y-5">
      {dbError && (
        <div className="rounded-sm border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Database belum terhubung — jalankan <code className="rounded bg-amber-100 px-1">npm run db:push</code>{" "}
          lalu <code className="rounded bg-amber-100 px-1">npm run db:seed</code>, atau impor katalog.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}>
            <Card className="transition-shadow hover:shadow-md">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-neutral-500">{c.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-shopee">{dbError ? "—" : c.value}</p>
                <p className="mt-0.5 text-[11px] text-neutral-400">{c.sub}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stok terendah (produk aktif)</CardTitle>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <p className="text-sm text-neutral-500">Belum ada data.</p>
            ) : (
              <ul className="divide-y divide-neutral-100 text-sm">
                {lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/produk/${p.id}`} className="min-w-0 hover:text-shopee">
                      <p className="line-clamp-1 text-neutral-800">{p.name}</p>
                      <p className="text-xs text-neutral-400">{p.sku}</p>
                    </Link>
                    <span className={p.stock <= 0 ? "text-sm font-semibold text-red-500" : "text-sm font-semibold text-neutral-700"}>
                      {p.stock} pcs
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Impor katalog terakhir</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-600">
            {stats.lastImport ? (
              <div className="space-y-1.5">
                <p>
                  <span className="font-medium">{stats.lastImport.filename}</span> —{" "}
                  {stats.lastImport.importedAt.toLocaleString("id-ID")}
                </p>
                <p className="flex flex-wrap gap-2">
                  <Badge>{stats.lastImport.createdCount} produk baru</Badge>
                  <Badge variant="muted">{stats.lastImport.updatedCount} diperbarui</Badge>
                  {stats.lastImport.errorCount > 0 && (
                    <Badge variant="danger">{stats.lastImport.errorCount} error baris</Badge>
                  )}
                </p>
                <p className="text-xs text-neutral-400">
                  Indikator &quot;stok per [tanggal]&quot; dipakai di situs — impor ulang bila stok ERP berubah.
                </p>
              </div>
            ) : (
              <p>
                Belum ada impor. Mulai dari{" "}
                <Link href="/admin/impor" className="font-medium text-shopee hover:underline">
                  Impor &amp; Ekspor
                </Link>
                .
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
              <a
                href="/api/export/orders"
                className="rounded-sm bg-shopee px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-shopee-dark"
              >
                ⬇ Ekspor Pesanan CSV
              </a>
              <Link
                href="/admin/impor"
                className="rounded-sm border border-shopee px-3 py-1.5 text-xs font-semibold text-shopee transition-colors hover:bg-shopee-light"
              >
                Impor Katalog CSV
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {stats.variants > 0 && !dbError ? (
        <p className="text-xs text-neutral-400">{stats.variants} varian produk terdaftar.</p>
      ) : null}
    </div>
  );
}
