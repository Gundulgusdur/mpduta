import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { BuyBox } from "@/components/product/buy-box";
import { Badge } from "@/components/ui/badge";
import { formatIDR } from "@/lib/format";

interface Props {
  params: Promise<{ slug: string }>;
}

async function getProduct(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      variants: { orderBy: { name: "asc" } },
      priceTiers: true,
      images: { orderBy: { position: "asc" } },
      category: true,
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getProduct(slug);
    if (product) {
      return {
        title: product.name,
        description: product.description ?? undefined,
      };
    }
  } catch {
    // DB belum siap (prisma db push belum dijalankan) — metadata default saja
  }
  return { title: "Produk" };
}

export default async function ProdukPage({ params }: Props) {
  const { slug } = await params;
  let product = null;
  try {
    product = await getProduct(slug);
  } catch {
    // DB belum siap
  }
  if (!product || !product.isActive) notFound();

  const productTiers = product.priceTiers
    .filter((t) => !t.variantId)
    .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }));

  const variantTiers: Record<string, { minQty: number; pricePerUnit: number }[]> = {};
  for (const t of product.priceTiers) {
    if (t.variantId) {
      (variantTiers[t.variantId] ??= []).push({
        minQty: t.minQty,
        pricePerUnit: Number(t.pricePerUnit),
      });
    }
  }

  const allPrices = [
    ...productTiers.map((t) => t.pricePerUnit),
    ...Object.values(variantTiers).flat().map((t) => t.pricePerUnit),
    Number(product.basePrice),
  ];
  const minPrice = Math.min(...allPrices);
  const galleryImages = product.images.map((i) => i.url);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <nav className="text-xs text-neutral-400">
        <Link href="/" className="hover:text-teal-700">
          Katalog
        </Link>
        {product.category && <> / {product.category.name}</>}
      </nav>

      <div className="mt-3 grid gap-8 lg:grid-cols-2">
        {/* Galeri */}
        <div>
          <div className="aspect-square w-full overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100">
            {galleryImages[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={galleryImages[0]} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-neutral-400">
                Foto produk belum tersedia
              </div>
            )}
          </div>
          {galleryImages.length > 1 && (
            <div className="mt-2 flex gap-2">
              {galleryImages.slice(1, 5).map((url) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={url} src={url} alt="" className="h-16 w-16 rounded-md border border-neutral-200 object-cover" />
              ))}
            </div>
          )}
        </div>

        {/* Info + BuyBox */}
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{product.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="text-lg font-semibold text-teal-800">
                mulai {formatIDR(minPrice)}/{product.unitLabel ?? "pcs"}
              </p>
              {product.isPreOrder && product.leadTimeDays && (
                <Badge variant="warning">
                  Pre-Order · ±{product.leadTimeDays} hari
                </Badge>
              )}
              {product.stock > 0 && product.stock < 100 && <Badge variant="coral">Stok terbatas</Badge>}
              {product.stock <= 0 && <Badge variant="muted">Stok habis — konfirmasi via WA</Badge>}
            </div>
          </div>

          {product.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-600">
              {product.description}
            </p>
          )}

          <BuyBox
            data={{
              slug: product.slug,
              name: product.name,
              basePrice: Number(product.basePrice),
              unitLabel: product.unitLabel ?? "pcs",
              isPreOrder: product.isPreOrder,
              leadTimeDays: product.leadTimeDays,
              variants: product.variants.map((v) => ({
                id: v.id,
                sku: v.sku,
                name: v.name,
                stock: v.stock,
                priceOverride: v.priceOverride !== null ? Number(v.priceOverride) : null,
              })),
              tiers: productTiers,
              variantTiers,
              whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "",
            }}
          />
        </div>
      </div>
    </main>
  );
}
