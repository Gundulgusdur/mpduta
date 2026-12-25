import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";

interface Props {
  searchParams: Promise<{ p?: string; v?: string; qty?: string }>;
}

// Checkout membaca DB per searchParams — blocking render.
export const instant = false;

export default async function CheckoutPage({ searchParams }: Props) {
  const sp = await searchParams;
  const qty = Math.max(1, Number(sp.qty) || 1);

  let summary: {
    productName: string;
    variantName: string | null;
    unitPrice: number;
    subtotal: number;
    isPreOrder: boolean;
    leadTimeDays: number | null;
    stock: number | null;
  } | null = null;

  if (sp.p) {
    try {
      const product = await prisma.product.findUnique({
        where: { slug: sp.p },
        include: { variants: true, priceTiers: true },
      });
      if (product) {
        const variant = product.variants.find((v) => v.id === sp.v) ?? null;
        const tiers = product.priceTiers
          .filter((t) => (variant ? t.variantId === variant.id : !t.variantId))
          .sort((a, b) => b.minQty - a.minQty);
        const tier = tiers.find((t) => qty >= t.minQty);
        const unitPrice = tier
          ? Number(tier.pricePerUnit)
          : variant?.priceOverride !== null && variant?.priceOverride !== undefined
            ? Number(variant.priceOverride)
            : Number(product.basePrice);
        summary = {
          productName: product.name,
          variantName: variant?.name ?? null,
          unitPrice,
          subtotal: unitPrice * qty,
          isPreOrder: product.isPreOrder,
          leadTimeDays: product.leadTimeDays,
          stock: variant ? variant.stock : product.stock,
        };
      }
    } catch {
      // DB belum siap
    }
  }

  const handlingFee = 2000; // TODO: tarif riil gateway (sprint checkout)
  const grandTotal = summary ? summary.subtotal + handlingFee : 0;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900">Checkout</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Batas waktu pembayaran <strong>24 jam</strong>. Dana aman: garansi retur bila
        rusak/kurang/salah kirim.
      </p>

      {!summary ? (
        <div className="mt-6 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-sm text-neutral-600">
          Belum ada item. Kembali ke{" "}
          <Link href="/" className="font-medium text-teal-700 hover:underline">
            katalog
          </Link>{" "}
          atau buka tautan direct produk.
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          {/* Ringkasan pesanan */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Pesanan Anda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="font-medium text-neutral-900">{summary.productName}</p>
                {summary.variantName && (
                  <p className="text-neutral-500">Varian: {summary.variantName}</p>
                )}
                <p className="text-neutral-500">
                  {qty} × {formatIDR(summary.unitPrice)}
                </p>
              </div>
              {summary.isPreOrder && summary.leadTimeDays && (
                <Badge variant="warning">Pre-Order · ±{summary.leadTimeDays} hari produksi</Badge>
              )}
              <div className="space-y-1 border-t border-neutral-200 pt-2">
                <p className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span>{formatIDR(summary.subtotal)}</span>
                </p>
                <p className="flex justify-between text-neutral-600">
                  <span>Biaya Penanganan (gateway)</span>
                  <span>{formatIDR(handlingFee)}</span>
                </p>
                <p className="flex justify-between text-neutral-600">
                  <span>Ongkir</span>
                  <span className="text-neutral-400">dihitung saat pilih kurir</span>
                </p>
                <p className="flex justify-between border-t border-neutral-200 pt-2 text-base font-bold text-teal-800">
                  <span>Total</span>
                  <span>{formatIDR(grandTotal)}</span>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Form alamat & pembayaran (skeleton — submit/disimpan: sprint 3) */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Data Penerima &amp; Pengiriman</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="nama">Nama lengkap</Label>
                  <Input id="nama" placeholder="Nama penerima" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wa">Nomor WhatsApp</Label>
                  <Input id="wa" placeholder="08xxxxxxxxxx" inputMode="tel" />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="alamat">Alamat lengkap</Label>
                <Textarea id="alamat" placeholder="Jalan, nomor rumah, patokan…" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="kecamatan">Kecamatan</Label>
                  <Input id="kecamatan" placeholder="Dasar hitung ongkir" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kota">Kabupaten/Kota</Label>
                  <Input id="kota" />
                </div>
              </div>
              <div className="rounded-lg bg-neutral-50 p-3 text-xs text-neutral-500">
                Pilihan kurir &amp; ongkir otomatis (RajaOngkir) + metode pembayaran Midtrans
                (QRIS / Virtual Account / e-wallet) aktif di sprint checkout. Desain/logo
                custom disepakati via WhatsApp setelah pesanan masuk.
              </div>
              <button
                type="button"
                disabled
                className="h-11 w-full rounded-md bg-orange-500 text-sm font-semibold text-white opacity-50"
              >
                Buat Pesanan (segera aktif)
              </button>
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
}
