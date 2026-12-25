import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Dashboard membaca agregat DB — blocking render.
export const instant = false;

export default async function AdminDashboard() {
  let stats = {
    products: 0,
    variants: 0,
    ordersTotal: 0,
    ordersPending: 0,
    lastImport: null as null | {
      filename: string;
      importedAt: Date;
      createdCount: number;
      updatedCount: number;
      errorCount: number;
    },
  };
  let dbError = false;

  try {
    const [products, variants, ordersTotal, ordersPending, lastImport] = await Promise.all([
      prisma.product.count(),
      prisma.productVariant.count(),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING_PAYMENT" } }),
      prisma.stockImport.findFirst({ orderBy: { importedAt: "desc" } }),
    ]);
    stats = { products, variants, ordersTotal, ordersPending, lastImport };
  } catch {
    dbError = true;
  }

  const cards = [
    { label: "Produk aktif", value: stats.products, href: "/admin/impor" },
    { label: "Varian", value: stats.variants, href: "/admin/impor" },
    { label: "Total pesanan", value: stats.ordersTotal, href: "/admin/pesanan" },
    { label: "Belum bayar", value: stats.ordersPending, href: "/admin/pesanan" },
  ];

  return (
    <div className="space-y-6">
      {dbError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Database belum terhubung — jalankan <code className="rounded bg-amber-100 px-1">npm run db:push</code>{" "}
          lalu <code className="rounded bg-amber-100 px-1">npm run db:seed</code>, atau impor katalog first.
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
                <p className="text-3xl font-bold text-neutral-900">{dbError ? "—" : c.value}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Impor katalog terakhir (stok snapshot)</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-neutral-600">
          {stats.lastImport ? (
            <div className="space-y-1">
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
              <Link href="/admin/impor" className="font-medium text-teal-700 hover:underline">
                Impor Katalog
              </Link>{" "}
              (format contoh: <code className="rounded bg-neutral-100 px-1">imports/katalog.example.csv</code>).
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
