import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL } from "@/lib/format";
import { Badge } from "@/components/ui/badge";import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// Daftar pesanan membaca DB — blocking render.
export const instant = false;

export default async function AdminPesananPage() {
  let orders: {
    id: string;
    number: string;
    status: string;
    grandTotal: unknown;
    createdAt: Date;
    customer: { name: string; phone: string };
    items: { productName: string; variantName: string | null; qty: number; sku: string }[];
  }[] = [];
  let dbError = false;

  try {
    orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        customer: { select: { name: true, phone: true } },
        items: { select: { productName: true, variantName: true, qty: true, sku: true } },
      },
    });
  } catch {
    dbError = true;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Pesanan Masuk{" "}
          <span className="font-normal text-neutral-400">
            (50 terbaru — detail &amp; aksi komplain di sprint panel lengkap)
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {dbError ? (
          <p className="text-sm text-neutral-500">
            Database belum terhubung — jalankan <code className="rounded bg-neutral-100 px-1">npm run db:push</code>.
          </p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-neutral-500">Belum ada pesanan.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No. Pesanan</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium text-neutral-900">
                      <Link href={`/admin/pesanan/${o.id}`} className="hover:text-shopee">
                        {o.number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-neutral-500">
                      {o.createdAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}
                    </TableCell>
                    <TableCell>
                      <p className="text-neutral-800">{o.customer.name}</p>
                      <p className="text-xs text-neutral-400">{o.customer.phone}</p>
                    </TableCell>
                    <TableCell className="max-w-64 text-xs text-neutral-500">
                      {o.items
                        .map((i) => `${i.sku}${i.variantName ? ` (${i.variantName})` : ""} ×${i.qty}`)
                        .join(", ")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={o.status === "PENDING_PAYMENT" ? "warning" : "default"}>
                        {ORDER_STATUS_LABEL[o.status] ?? o.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-shopee">
                      <Link href={`/admin/pesanan/${o.id}`} className="hover:underline">
                        {formatIDR(String(o.grandTotal))}
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
