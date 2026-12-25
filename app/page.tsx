import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

// Route membaca DB saat render (katalog) — blocking render, bukan instant/PPR.
export const instant = false;

interface HomeProduct {
  id: string;
  name: string;
  slug: string;
  unitLabel: string | null;
  isPreOrder: boolean;
  leadTimeDays: number | null;
  stock: number;
  basePrice: unknown;
  category: { name: string } | null;
  priceTiers: { minQty: number; pricePerUnit: unknown }[];
  images: { url: string }[];
}

function minPrice(p: HomeProduct): number {
  const tierPrices = p.priceTiers.map((t) => Number(t.pricePerUnit));
  return Math.min(Number(p.basePrice), ...(tierPrices.length ? tierPrices : [Number(p.basePrice)]));
}

export default async function HomePage() {
  let categories: { id: string; name: string; _count: { products: number } }[] = [];
  let products: HomeProduct[] = [];
  let dbError = false;

  try {
    const [cats, prods] = await Promise.all([
      prisma.category.findMany({
        include: { _count: { select: { products: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        include: {
          category: { select: { name: true } },
          priceTiers: { select: { minQty: true, pricePerUnit: true } },
          images: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 24,
      }),
    ]);
    categories = cats;
    products = prods as HomeProduct[];
  } catch {
    dbError = true;
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      {/* Hero */}
      <section className="rounded-2xl bg-teal-700 p-8 text-white">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Sablon Cup Plastik &amp; Packaging Custom
        </h1>
        <p className="mt-2 max-w-xl text-sm text-teal-50">
          Tier harga grosir transparan · desain disepakati via WhatsApp · garansi retur jelas
          untuk pesanan rusak/kurang/salah kirim.
        </p>
      </section>

      {/* Kategori */}
      {categories.length > 0 && (
        <section className="mt-6">
          <h2 className="text-base font-semibold text-neutral-900">Kategori</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories
              .filter((c) => c._count.products > 0)
              .map((c) => (
                <span
                  key={c.id}
                  className="rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800"
                >
                  {c.name} ({c._count.products})
                </span>
              ))}
          </div>
        </section>
      )}

      {/* Produk */}
      <section className="mt-8">
        <h2 className="text-base font-semibold text-neutral-900">Produk</h2>

        {dbError ? (
          <div className="mt-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-sm text-neutral-600">
            Database belum terhubung. Jalankan <code className="rounded bg-neutral-200 px-1">npm run db:push</code>{" "}
            lalu <code className="rounded bg-neutral-200 px-1">npm run db:seed</code> (atau impor katalog
            via <code className="rounded bg-neutral-200 px-1">/admin/impor</code>).
          </div>
        ) : products.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-sm text-neutral-600">
            Katalog masih kosong. Impor file CSV dari ERP di{" "}
            <Link href="/admin/impor" className="font-medium text-teal-700 hover:underline">
              /admin/impor
            </Link>{" "}
            atau jalankan seed demo.
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <Link key={p.id} href={`/produk/${p.slug}`} className="group">
                <Card className="overflow-hidden transition-shadow group-hover:shadow-md">
                  <div className="flex aspect-square items-center justify-center bg-neutral-100">
                    {p.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.images[0].url}
                        alt={p.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-neutral-400">Foto produk</span>
                    )}
                  </div>
                  <CardContent className="space-y-1 p-3">
                    {p.category && (
                      <p className="text-[11px] text-neutral-400">{p.category.name}</p>
                    )}
                    <p className="line-clamp-2 text-sm font-medium text-neutral-900">{p.name}</p>
                    <div className="flex flex-wrap gap-1">
                      {p.isPreOrder && p.leadTimeDays ? (
                        <Badge variant="warning">PO ±{p.leadTimeDays} hari</Badge>
                      ) : null}
                      {p.stock <= 0 ? <Badge variant="muted">Stok habis</Badge> : null}
                    </div>
                    <p className="text-sm font-bold text-teal-800">
                      mulai {formatIDR(minPrice(p))}
                      <span className="text-[11px] font-normal text-neutral-400">
                        /{p.unitLabel ?? "pcs"}
                      </span>
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
