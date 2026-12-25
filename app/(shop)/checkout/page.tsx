import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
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
    slug: string;
    productName: string;
    imageUrl: string | null;
    variantName: string | null;
    unitLabel: string;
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
        include: {
          variants: true,
          priceTiers: true,
          images: { orderBy: { position: "asc" }, take: 1 },
        },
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
          slug: product.slug,
          productName: product.name,
          imageUrl: product.images[0]?.url ?? null,
          variantName: variant?.name ?? null,
          unitLabel: product.unitLabel ?? "pcs",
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
    <main className="mx-auto max-w-6xl px-3 py-3 sm:px-4 sm:py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold text-neutral-900">Checkout</h1>
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-shopee-light px-2.5 py-1 text-[11px] font-medium text-shopee">
          🛡️ Garansi retur 3×24 jam · Pembayaran aman (Midtrans)
        </span>
      </div>

      {!summary ? (
        <div className="mt-3 rounded-sm bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-shopee-soft text-4xl">
            🧾
          </div>
          <p className="mt-4 font-semibold text-neutral-800">Belum ada item untuk checkout</p>
          <p className="mt-1 text-sm text-neutral-500">
            Kembali ke katalog atau buka tautan direct produk untuk mulai memesan.
          </p>
          <Link
            href="/#produk"
            className="mt-5 inline-flex h-10 items-center rounded-sm bg-shopee px-6 text-sm font-semibold text-white transition-colors hover:bg-shopee-dark"
          >
            Ke Katalog
          </Link>
        </div>
      ) : (
        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          {/* Kolom kiri */}
          <div className="space-y-3">
            {/* Alamat pengiriman */}
            <section className="rounded-sm border-l-4 border-shopee bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-shopee-light text-shopee">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s7-6.1 7-11.5A7 7 0 1 0 5 9.5C5 14.9 12 21 12 21Z" />
                    <circle cx="12" cy="9.5" r="2.4" />
                  </svg>
                </span>
                <h2 className="text-sm font-semibold text-neutral-900">Alamat Pengiriman</h2>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="nama">Nama lengkap</Label>
                  <Input id="nama" placeholder="Nama penerima" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wa">Nomor WhatsApp</Label>
                  <Input id="wa" placeholder="08xxxxxxxxxx" inputMode="tel" />
                </div>
              </div>
              <div className="mt-3 space-y-1">
                <Label htmlFor="alamat">Alamat lengkap</Label>
                <Textarea id="alamat" placeholder="Jalan, nomor rumah, patokan…" />
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="kecamatan">Kecamatan</Label>
                  <Input id="kecamatan" placeholder="Dasar hitung ongkir" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kota">Kabupaten/Kota</Label>
                  <Input id="kota" />
                </div>
              </div>
              <p className="mt-3 rounded-sm bg-shopee-soft px-3 py-2 text-[11px] leading-relaxed text-neutral-500">
                Pilihan kurir &amp; ongkir otomatis (RajaOngkir) + metode pembayaran Midtrans
                (QRIS / Virtual Account / e-wallet) aktif di sprint checkout.
              </p>
            </section>

            {/* Daftar produk */}
            <section className="rounded-sm bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-neutral-900">Produk Dipesan</h2>
                <span className="text-xs text-neutral-400">
                  {summary.variantName ? `Varian: ${summary.variantName}` : "Tanpa varian"}
                </span>
              </div>

              <div className="mt-3 flex gap-3 border-t border-neutral-100 pt-3">
                <Link
                  href={`/produk/${summary.slug}`}
                  className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-neutral-100 bg-neutral-50 text-[10px] text-neutral-400"
                >
                  {summary.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={summary.imageUrl} alt={summary.productName} className="h-full w-full object-cover" />
                  ) : (
                    "Foto"
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/produk/${summary.slug}`}
                    className="line-clamp-2 text-sm font-medium text-neutral-800 hover:text-shopee"
                  >
                    {summary.productName}
                  </Link>
                  {summary.variantName && (
                    <p className="mt-0.5 text-xs text-neutral-500">Varian: {summary.variantName}</p>
                  )}
                  <p className="mt-1 text-xs text-neutral-500">
                    {formatIDR(summary.unitPrice)} × {qty} {summary.unitLabel}
                  </p>
                  {summary.isPreOrder && summary.leadTimeDays ? (
                    <div className="mt-1.5">
                      <Badge variant="warning">Pre-Order · ±{summary.leadTimeDays} hari produksi</Badge>
                    </div>
                  ) : null}
                </div>
                <div className="shrink-0 text-right text-sm font-semibold text-shopee">
                  {formatIDR(summary.subtotal)}
                </div>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-sm bg-neutral-50 px-3 py-2.5 text-xs text-neutral-500">
                <span aria-hidden="true">💬</span>
                <p>
                  Desain/logo custom disepakati via WhatsApp setelah pesanan masuk. Batas waktu
                  pembayaran <strong className="text-neutral-700">24 jam</strong>.
                </p>
              </div>
            </section>

            {/* Metode pembayaran (placeholder) */}
            <section className="rounded-sm bg-white p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-neutral-900">Metode Pembayaran</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {["QRIS", "Virtual Account", "E-Wallet", "Kartu"].map((m) => (
                  <span
                    key={m}
                    className="rounded-sm border border-neutral-200 px-3 py-1.5 text-xs text-neutral-500"
                  >
                    {m}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-neutral-400">
                Dipilih otomatis setelah alamat &amp; kurir terisi (Midtrans).
              </p>
            </section>
          </div>

          {/* Kolom kanan — ringkasan sticky */}
          <aside className="lg:sticky lg:top-28">
            <section className="rounded-sm bg-white p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-neutral-900">Ringkasan Belanja</h2>
              <div className="mt-3 space-y-2 border-t border-neutral-100 pt-3 text-sm">
                <p className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span className="text-neutral-800">{formatIDR(summary.subtotal)}</span>
                </p>
                <p className="flex justify-between text-neutral-600">
                  <span>Biaya Penanganan (gateway)</span>
                  <span className="text-neutral-800">{formatIDR(handlingFee)}</span>
                </p>
                <p className="flex justify-between text-neutral-600">
                  <span>Ongkir</span>
                  <span className="text-neutral-400">dihitung saat pilih kurir</span>
                </p>
                <div className="flex items-center justify-between border-t border-neutral-100 pt-3">
                  <span className="font-medium text-neutral-900">Total</span>
                  <span className="text-xl font-bold text-shopee">{formatIDR(grandTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled
                title="Checkout aktif di sprint berikut"
                className="mt-4 h-11 w-full cursor-not-allowed rounded-sm bg-shopee text-sm font-semibold text-white opacity-60"
              >
                Buat Pesanan
              </button>
              <p className="mt-2 text-center text-[11px] text-neutral-400">
                Tombol aktif setelah integrasi Midtrans &amp; RajaOngkir.
              </p>

              <ul className="mt-4 space-y-1.5 border-t border-neutral-100 pt-3 text-[11px] text-neutral-500">
                <li>🛡️ Garansi retur 3×24 jam setelah barang tiba</li>
                <li>🎨 Desain disepakati via WhatsApp</li>
                <li>📦 {summary.isPreOrder && summary.leadTimeDays ? `Pre-Order ±${summary.leadTimeDays} hari` : "Siap kirim"}</li>
              </ul>
            </section>

            <Link
              href="/keranjang"
              className="mt-3 inline-block text-xs font-medium text-shopee hover:underline"
            >
              ← Kembali ke keranjang
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}
