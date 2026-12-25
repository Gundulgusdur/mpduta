import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

// Daftar pesanan membaca DB — blocking render.
export const instant = false;

const STATUS_BADGE: Record<string, "default" | "coral" | "warning" | "muted" | "outline"> = {
  PENDING_PAYMENT: "warning",
  AWAITING_DESIGN: "coral",
  IN_PRODUCTION: "coral",
  SHIPPED: "default",
  DELIVERED: "default",
  COMPLETED: "outline",
  CANCELLED: "muted",
  REFUNDED: "muted",
};

export default async function PesananPage() {
  let orders: {
    id: string;
    number: string;
    status: string;
    grandTotal: unknown;
    createdAt: Date;
    items: { productName: string; variantName: string | null; qty: number }[];
  }[] = [];
  let dbError = false;

  try {
    orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { items: { select: { productName: true, variantName: true, qty: true } } },
    });
  } catch {
    dbError = true;
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900">Pesanan Saya</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Pencarian pesanan via nomor WhatsApp aktif di sprint checkout — sementara ini
        menampilkan 20 pesanan terbaru.
      </p>

      {dbError ? (
        <div className="mt-6 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-sm text-neutral-600">
          Database belum terhubung. Jalankan <code className="rounded bg-neutral-200 px-1">npm run db:push</code>{" "}
          lalu <code className="rounded bg-neutral-200 px-1">npm run db:seed</code>.
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-sm text-neutral-600">
          Belum ada pesanan. Mulai dari{" "}
          <Link href="/" className="font-medium text-teal-700 hover:underline">
            katalog
          </Link>
          .
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((o) => (
            <Card key={o.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-medium text-neutral-900">{o.number}</p>
                  <p className="text-xs text-neutral-500">
                    {o.createdAt.toLocaleDateString("id-ID")} ·{" "}
                    {o.items
                      .map((i) => `${i.productName}${i.variantName ? ` (${i.variantName})` : ""} ×${i.qty}`)
                      .join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={STATUS_BADGE[o.status] ?? "outline"}>
                    {ORDER_STATUS_LABEL[o.status] ?? o.status}
                  </Badge>
                  <span className="text-sm font-semibold text-teal-800">
                    {formatIDR(String(o.grandTotal))}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
