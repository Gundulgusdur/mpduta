import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { BuyBox, type BuyBoxData } from "@/components/product/buy-box";
import { formatIDR } from "@/lib/format";
import { getStoreProfile } from "@/lib/admin/settings";

interface Props {
  params: Promise<{ slug: string }>;
}

// PDP membaca DB per slug — blocking render.
export const instant = false;

async function getProduct(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      variants: { orderBy: { name: "asc" } },
      priceTiers: true,
      images: { orderBy: { position: "asc" } },
      category: true,
      reviews: {
        orderBy: { createdAt: "desc" },
        include: { customer: { select: { name: true } } },
      },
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
  const profile = await getStoreProfile();
  try {
    product = await getProduct(slug);
  } catch {
    // DB belum siap
  }
  if (!product || !product.isActive) notFound();

  const productTiers = product.priceTiers
    .filter((t) => !t.variantId)
    .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }));

  const productReviews = product.reviews.filter((r) => r.productId === product.id);
  const reviewCount = productReviews.length;
  const avgRating = reviewCount
    ? productReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
    : 0;

  const variantTiers: Record<string, { minQty: number; pricePerUnit: number }[]> = {};
  for (const t of product.priceTiers) {
    if (t.variantId) {
      (variantTiers[t.variantId] ??= []).push({
        minQty: t.minQty,
        pricePerUnit: Number(t.pricePerUnit),
      });
    }
  }

  const productTiersSorted = [...productTiers].sort((a, b) => a.minQty - b.minQty);
  const entryTier = productTiersSorted[0] ?? null;
  const startPrice = entryTier ? entryTier.pricePerUnit : Number(product.basePrice);
  const startQty = entryTier?.minQty ?? null;

  const galleryImages = product.images.map((i) => i.url);
  const unitLabel = product.unitLabel ?? "pcs";

  const buyBoxData: BuyBoxData = {
    slug: product.slug,
    name: product.name,
    basePrice: Number(product.basePrice),
    unitLabel,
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
    whatsapp: profile.whatsapp || process.env.NEXT_PUBLIC_WHATSAPP || "",
    imageUrl: galleryImages[0] ?? null,
  };

  return (
    <main className="mx-auto max-w-6xl px-3 py-3 sm:px-4 sm:py-4">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1 text-xs text-neutral-500">
        <Link href="/" className="hover:text-shopee">
          Katalog
        </Link>
        {product.category ? (
          <>
            <span className="text-neutral-300">/</span>
            <Link href={`/?kategori=${product.category.slug}`} className="hover:text-shopee">
              {product.category.name}
            </Link>
          </>
        ) : null}
        <span className="text-neutral-300">/</span>
        <span className="line-clamp-1 text-neutral-800">{product.name}</span>
      </nav>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        {/* Galeri */}
        <div className="mx-auto w-full max-w-[520px] self-start rounded-xl border border-neutral-200/60 bg-white p-3 lg:mx-0 lg:max-w-none">
          <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-neutral-50">
            {galleryImages[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={galleryImages[0]}
                alt={product.name}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-neutral-400">
                Foto produk belum tersedia
              </div>
            )}
            {product.isPreOrder && product.leadTimeDays ? (
              <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-1 text-[11px] font-semibold text-shopee shadow-sm backdrop-blur">
                Pre-Order ±{product.leadTimeDays} hari
              </span>
            ) : null}
          </div>
          {galleryImages.length > 1 ? (
            <div className="mt-2 flex gap-2">
              {galleryImages.slice(1, 5).map((url) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={url}
                  src={url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-16 w-16 rounded-xl border border-neutral-200 object-cover hover:border-shopee"
                />
              ))}
            </div>
          ) : null}
        </div>

        {/* Info + BuyBox */}
        <div className="rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
          <h1 className="text-lg font-medium leading-snug text-neutral-900 sm:text-xl">
            {product.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
            {product.category ? (
              <span className="rounded-xl bg-shopee-light px-2 py-0.5 font-medium text-shopee">
                {product.category.name}
              </span>
            ) : null}
            <span>
              Stok:{" "}
              <span className={product.stock > 0 ? "font-medium text-neutral-700" : "font-medium text-red-500"}>
                {product.stock > 0 ? product.stock : "habis"}
              </span>
            </span>
            <span>SKU: {product.sku}</span>
            <span>
              Harga mulai {formatIDR(startPrice)}/{unitLabel}
              {startQty ? ` · min ${startQty} ${unitLabel}` : ""}
            </span>
            {reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1">
                <span className="text-amber-500">★</span>
                <span className="font-medium text-neutral-700">{avgRating.toFixed(1)}</span>
                <span className="text-neutral-400">({reviewCount} ulasan)</span>
              </span>
            ) : null}
          </div>

          <div className="mt-4 border-t border-neutral-100 pt-4">
            <BuyBox {...buyBoxData} />
          </div>
        </div>
      </div>

      {/* Deskripsi & info produk */}
      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section className="rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-6">
          <h2 className="text-base font-semibold text-neutral-900">Deskripsi Produk</h2>
          {product.description ? (
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-600">
              {product.description}
            </p>
          ) : (
            <p className="mt-3 text-sm text-neutral-400">Belum ada deskripsi untuk produk ini.</p>
          )}
          <ul className="mt-4 space-y-1.5 text-sm text-neutral-600">
            <li>✓ Desain/logo final disepakati via WhatsApp setelah pesanan masuk.</li>
            <li>✓ Garansi retur bila barang rusak, kurang, atau salah kirim (klaim maks. 3×24 jam setelah tiba).</li>
            <li>✓ Harga grosir otomatis mengikuti jumlah yang dipilih.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-neutral-900">Informasi Produk</h2>
          <dl className="mt-3 divide-y divide-neutral-100 text-sm">
            <div className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-neutral-400">Kategori</dt>
              <dd className="text-neutral-700">{product.category?.name ?? "—"}</dd>
            </div>
            <div className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-neutral-400">Satuan</dt>
              <dd className="text-neutral-700">{unitLabel}</dd>
            </div>
            <div className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-neutral-400">Ketersediaan</dt>
              <dd className="text-neutral-700">
                {product.isPreOrder && product.leadTimeDays
                  ? `Pre-Order ±${product.leadTimeDays} hari setelah desain disepakati`
                  : "Siap kirim"}
              </dd>
            </div>
            <div className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-neutral-400">Stok</dt>
              <dd className="text-neutral-700">{product.stock} {unitLabel}</dd>
            </div>
            <div className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-neutral-400">Varian</dt>
              <dd className="text-neutral-700">
                {product.variants.length > 0
                  ? product.variants.map((v) => v.name).join(", ")
                  : "—"}
              </dd>
            </div>
            <div className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-neutral-400">SKU</dt>
              <dd className="text-neutral-700">{product.sku}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Ulasan pembeli terverifikasi */}
      {reviewCount > 0 ? (
        <section className="mt-3 rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-neutral-900">Ulasan Pembeli</h2>
            <span className="text-xs text-neutral-500">
              ★ {avgRating.toFixed(1)} dari {reviewCount} ulasan terverifikasi
            </span>
          </div>
          <ul className="mt-2 divide-y divide-neutral-100">
            {productReviews.map((r) => (
              <li key={r.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-neutral-800">
                    {r.customer.name?.trim() || "Pelanggan"}
                  </span>
                  <span className="shrink-0 text-[11px] text-amber-500">
                    {"★".repeat(Math.max(0, Math.min(5, r.rating)))}
                    {"☆".repeat(Math.max(0, 5 - r.rating))}
                  </span>
                </div>
                {r.body ? (
                  <p className="mt-1 text-sm leading-relaxed text-neutral-600">{r.body}</p>
                ) : null}
                <p className="mt-1 text-[11px] text-neutral-400">
                  {r.createdAt.toLocaleDateString("id-ID")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
