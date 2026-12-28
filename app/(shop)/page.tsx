import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import { formatIDR, waLink } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  getHomeContent,
  getStoreProfile,
  defaultHomeContent,
  defaultProfile,
} from "@/lib/admin/settings";
import { storeAddressLines } from "@/lib/maps";
import type { HomeSectionKey } from "@/lib/home-sections";
import { ProductCard, type ProductCardData } from "@/components/product/product-card";
import { FlashSaleCountdown } from "@/components/product/flash-sale-countdown";

// Route membaca DB saat render (katalog) — blocking render, bukan instant/PPR.
export const instant = false;

const ENV_WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP ?? "";

interface HomeVariant {
  id: string;
  name: string;
  stock: number;
  priceOverride: unknown;
}

interface HomeTier {
  minQty: number;
  pricePerUnit: unknown;
  variantId: string | null;
}

interface HomeProduct {
  id: string;
  name: string;
  slug: string;
  unitLabel: string | null;
  isPreOrder: boolean;
  leadTimeDays: number | null;
  stock: number;
  basePrice: unknown;
  variants: HomeVariant[];
  priceTiers: HomeTier[];
  images: { url: string }[];
  reviews: { rating: number }[];
}

interface HomeVoucher {
  id: string;
  code: string;
  type: string;
  value: unknown;
  minPurchase: unknown;
  maxDiscount: unknown;
}

interface HomeBundle {
  id: string;
  name: string;
  slug: string;
  price: unknown;
  items: { qty: number; product: { name: string } }[];
}

interface HomeProps {
  searchParams: Promise<{ q?: string; kategori?: string }>;
}

/** Ubah produk DB menjadi data kartu + item keranjang untuk varian default. */
function buildCard(p: HomeProduct): ProductCardData {
  const basePrice = Number(p.basePrice);
  // Harga termurah (tier apa pun) — dipakai untuk badge "hemat s.d. X%".
  const bestPrice = Math.min(basePrice, ...p.priceTiers.map((t) => Number(t.pricePerUnit)));
  const discountPct =
    basePrice > 0 && bestPrice < basePrice
      ? Math.round((1 - bestPrice / basePrice) * 100)
      : 0;

  // Harga masuk = tier terkecil (qty minimum) supaya "harga mulai" bukan harga volume tertinggi.
  const entryTiers = p.priceTiers
    .filter((t) => !t.variantId)
    .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }))
    .sort((a, b) => a.minQty - b.minQty);
  const entryTier = entryTiers[0] ?? null;
  const startPrice = entryTier ? entryTier.pricePerUnit : basePrice;
  const startQty = entryTier?.minQty ?? null;

  // Varian default untuk tombol keranjang: varian pertama yang stoknya > 0.
  const chosen = p.variants.find((v) => v.stock > 0) ?? p.variants[0] ?? null;
  const variantTiers = chosen
    ? p.priceTiers
        .filter((t) => t.variantId === chosen.id)
        .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }))
    : [];
  const tiers =
    variantTiers.length > 0
      ? variantTiers
      : p.priceTiers
          .filter((t) => !t.variantId)
          .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }));
  const unitPrice =
    chosen && chosen.priceOverride !== null && chosen.priceOverride !== undefined
      ? Number(chosen.priceOverride)
      : basePrice;

  const ratings = p.reviews.map((r) => r.rating).filter((r) => Number.isFinite(r));
  const rating = ratings.length
    ? ratings.reduce((a, b) => a + b, 0) / ratings.length
    : null;

  return {
    slug: p.slug,
    name: p.name,
    imageUrl: p.images[0]?.url ?? null,
    unitLabel: p.unitLabel ?? "pcs",
    isPreOrder: p.isPreOrder,
    leadTimeDays: p.leadTimeDays,
    stock: p.stock,
    basePrice,
    startPrice,
    startQty,
    discountPct,
    rating,
    reviewCount: ratings.length,
    cartItem: {
      slug: p.slug,
      name: p.name,
      image: p.images[0]?.url ?? null,
      variantId: chosen?.id ?? null,
      variantName: chosen?.name ?? null,
      unitLabel: p.unitLabel ?? "pcs",
      unitPrice,
      tiers,
    },
  };
}

function voucherLabel(v: HomeVoucher): string {
  const value = Number(v.value);
  const base = v.type === "PERCENT" ? `Diskon ${value}%` : `Potongan ${formatIDR(value)}`;
  const hasMax = v.maxDiscount !== null && v.maxDiscount !== undefined;
  return hasMax ? `${base} s.d. ${formatIDR(Number(v.maxDiscount))}` : base;
}

export default async function HomePage({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const kategori = (sp.kategori ?? "").trim();
  const isFiltered = Boolean(q || kategori);

  let categories: { id: string; name: string; slug: string; _count: { products: number } }[] = [];
  let products: HomeProduct[] = [];
  let vouchers: HomeVoucher[] = [];
  let bundles: HomeBundle[] = [];
  let home = defaultHomeContent();
  let profile = defaultProfile();
  let whatsapp = ENV_WHATSAPP;
  let dbError = false;

  try {
    const [cats, prods, voucherRows, bundleRows, homeContent, storeProfile] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        include: { _count: { select: { products: true } } },
        orderBy: [{ sortOrder: "desc" }, { name: "asc" }],
      }),
      prisma.product.findMany({
        where: {
          isActive: true,
          showInHome: true,
          ...(kategori ? { category: { slug: kategori } } : {}),
          ...(q
            ? {
                OR: [
                  { name: { contains: q, mode: "insensitive" as const } },
                  { category: { name: { contains: q, mode: "insensitive" as const } } },
                ],
              }
            : {}),
        },
        include: {
          variants: {
            select: { id: true, name: true, stock: true, priceOverride: true },
            orderBy: { name: "asc" },
          },
          priceTiers: { select: { minQty: true, pricePerUnit: true, variantId: true } },
          images: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
          reviews: { select: { rating: true } },
        },
        orderBy: [{ sortOrder: "desc" }, { createdAt: "desc" }],
        take: 24,
      }),
      prisma.voucher.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        take: 2,
      }),
      prisma.bundle.findMany({
        where: { isActive: true },
        include: { items: { include: { product: { select: { name: true } } } } },
        take: 1,
      }),
      getHomeContent(),
      getStoreProfile(),
    ]);
    categories = cats;
    products = prods as unknown as HomeProduct[];
    vouchers = voucherRows as unknown as HomeVoucher[];
    bundles = bundleRows as unknown as HomeBundle[];
    home = homeContent;
    profile = storeProfile;
    whatsapp = storeProfile.whatsapp || ENV_WHATSAPP;
  } catch {
    dbError = true;
  }

  const cards = products.map((p) => ({ id: p.id, card: buildCard(p) }));
  const activeCategory = categories.find((c) => c.slug === kategori);
  const waDigits = whatsapp.replace(/\D/g, "");
  const bundle = bundles[0];

  // Flash sale: mode "manual" memakai produk pilihan admin; "auto" memakai produk
  // ber-tier diskon (harga grosir lebih murah dari harga dasar).
  const flashQuery = home.flashSale.mode === "manual" ? home.flashSale.productIds : [];
  let flashCards: { id: string; card: ProductCardData }[] = [];
  if (!dbError) {
    if (flashQuery.length > 0) {
      try {
        const picked = await prisma.product.findMany({
          where: { id: { in: flashQuery }, isActive: true },
          include: {
            variants: {
              select: { id: true, name: true, stock: true, priceOverride: true },
              orderBy: { name: "asc" },
            },
            priceTiers: { select: { minQty: true, pricePerUnit: true, variantId: true } },
            images: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
            reviews: { select: { rating: true } },
          },
        });
        flashCards = picked
          .map((p) => ({ id: p.id, card: buildCard(p as unknown as HomeProduct) }))
          .slice(0, home.flashSale.maxItems);
      } catch {
        flashCards = [];
      }
    } else {
      flashCards = cards.filter((c) => c.card.discountPct > 0).slice(0, home.flashSale.maxItems);
    }
  }

  const addressLines = storeAddressLines(profile.address);
  const hasLocation = addressLines.length > 0 || Boolean(profile.mapsUrl || profile.mapsEmbedUrl);

  /** Section tampil bila diaktifkan admin DAN punya konten. */
  const isVisible = (key: HomeSectionKey): boolean => {
    const section = home.sections.find((s) => s.key === key);
    if (!section?.enabled) return false;
    switch (key) {
      case "trustStrip":
        return home.trustStrip.length > 0;
      case "caraPesan":
        return home.steps.length > 0;
      case "flashSale":
        return !isFiltered && flashCards.length > 0;
      case "kategori":
        return categories.length > 0;
      case "testimoni":
        return !isFiltered && home.testimonials.length > 0;
      case "lokasi":
        return !isFiltered && hasLocation;
      default:
        return true; // hero & grid produk selalu tampil
    }
  };

  const flashVisible = isVisible("flashSale");

  // ─── Node per section (urutannya diatur di /admin/beranda) ──────────────────

  const heroNode: ReactNode = (
    <section className="grid gap-3 lg:grid-cols-3">
      <div className="relative overflow-hidden rounded-2xl border border-neutral-200/70 bg-white p-6 sm:p-8 lg:col-span-2">
        <span className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-shopee-light" />
        <span className="pointer-events-none absolute -bottom-24 right-20 h-44 w-44 rounded-full bg-shopee-soft" />
        <span className="pointer-events-none absolute bottom-6 right-10 hidden text-7xl opacity-15 sm:block">
          🥤
        </span>

        <p className="relative inline-flex items-center gap-1.5 rounded-full bg-shopee-light px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-shopee">
          <span className="h-1.5 w-1.5 rounded-full bg-shopee" />
          {home.heroBadge}
        </p>
        <h1 className="relative mt-4 max-w-lg text-3xl font-extrabold leading-[1.1] tracking-tight text-neutral-900 sm:text-4xl">
          {home.heroTitle} <span className="text-shopee">{home.heroHighlight}</span>
        </h1>
        <p className="relative mt-3 max-w-md text-sm leading-relaxed text-neutral-500">
          {home.heroSubtitle}
        </p>
        <div className="relative mt-6 flex flex-wrap items-center gap-2.5">
          <a
            href="#produk"
            className="inline-flex h-11 items-center rounded-lg bg-ink px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-800"
          >
            Belanja Sekarang
          </a>
          {flashVisible ? (
            <a
              href="#flash-sale"
              className="inline-flex h-11 items-center rounded-lg border border-neutral-200 px-5 text-sm font-semibold text-neutral-700 transition-colors hover:border-neutral-300 hover:text-neutral-900"
            >
              Lihat Flash Sale
            </a>
          ) : null}
        </div>
        {home.trustPoints.length > 0 ? (
          <ul className="relative mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-neutral-500">
            {home.trustPoints.map((p) => (
              <li key={p}>✓ {p}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        {vouchers.map((v) => (
          <div
            key={v.id}
            className="flex flex-1 items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3.5"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-shopee-light text-xl">
              🎟️
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-neutral-900">
                Voucher <span className="text-shopee">{v.code}</span>
              </p>
              <p className="text-xs text-neutral-500">{voucherLabel(v)}</p>
              {v.minPurchase !== null && v.minPurchase !== undefined ? (
                <p className="text-[11px] text-neutral-400">
                  Min. belanja {formatIDR(Number(v.minPurchase))}
                </p>
              ) : null}
            </div>
            <span className="ml-auto hidden shrink-0 rounded-xl bg-shopee-light px-2 py-1 text-[10px] font-semibold text-shopee sm:inline">
              Tersedia
            </span>
          </div>
        ))}

        {bundle ? (
          <div className="flex flex-1 flex-col justify-between rounded-xl border border-neutral-200 bg-white p-3.5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-shopee">
                Paket Hemat
              </p>
              <p className="mt-1 text-sm font-semibold leading-snug text-neutral-900">
                {bundle.name}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                {bundle.items.map((it) => `${it.qty}× ${it.product.name}`).join(" + ")}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-lg font-bold text-shopee">
                {formatIDR(Number(bundle.price))}
              </span>
              {waDigits ? (
                <a
                  href={waLink(
                    waDigits,
                    `Halo, saya mau pesan paket *${bundle.name}* (${formatIDR(Number(bundle.price))}). Apakah stok tersedia?`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
                >
                  Pesan via WA
                </a>
              ) : null}
            </div>
          </div>
        ) : null}

        {vouchers.length === 0 && !bundle && !dbError ? (
          <div className="flex flex-1 flex-col justify-center rounded-xl border border-neutral-200 bg-white p-4 text-xs text-neutral-500">
            <p className="text-sm font-semibold text-neutral-800">Belanja grosir makin hemat</p>
            <ul className="mt-1.5 space-y-1">
              <li>✓ Tier harga otomatis per jumlah</li>
              <li>✓ Pre-order dengan lead time jelas</li>
              <li>✓ Garansi retur 3×24 jam</li>
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );

  const trustStripNode: ReactNode = (
    <section className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-neutral-200/60 bg-white p-3 sm:grid-cols-4 sm:gap-3 sm:p-4">
      {home.trustStrip.map((t) => (
        <div key={`${t.icon}-${t.title}`} className="flex items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-shopee-soft text-xl">
            {t.icon}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold leading-snug text-neutral-800">{t.title}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">{t.desc}</p>
          </div>
        </div>
      ))}
    </section>
  );

  const caraPesanNode: ReactNode = (
    <section className="mt-3 rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
      <h2 className="text-sm font-bold text-neutral-800">
        Cara Pesan — {home.steps.length} Langkah
      </h2>
      <div
        className={cn(
          "mt-4 grid gap-4",
          home.steps.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3",
        )}
      >
        {home.steps.map((s, i) => (
          <div key={`${s.title}-${i}`} className="relative flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-shopee text-sm font-black text-white">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-bold text-neutral-800">{s.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  const flashSaleNode: ReactNode = (
    <section
      id="flash-sale"
      className="mt-3 scroll-mt-28 rounded-xl border border-neutral-200/60 bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-bold tracking-tight text-neutral-900">Flash Sale</span>
          <span className="rounded-full bg-shopee-light px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-shopee">
            {home.flashSale.badge}
          </span>
          <span className="hidden text-xs font-medium text-neutral-500 sm:inline">
            Berakhir dalam
          </span>
          <FlashSaleCountdown endsAt={home.flashSale.endsAt} />
        </div>
        <Link href="#produk" className="text-xs font-medium text-shopee hover:underline">
          Lihat Semua ›
        </Link>
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 sm:gap-3">
        {flashCards.map(({ id, card }) => (
          <ProductCard key={id} product={card} className="w-36 shrink-0 sm:w-44" />
        ))}
      </div>
    </section>
  );

  const kategoriNode: ReactNode = (
    <section id="kategori" className="mt-3 scroll-mt-28 rounded-xl border border-neutral-200/60 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-neutral-800">Kategori Pilihan</h2>
        {isFiltered ? (
          <Link href="/" className="text-xs font-medium text-shopee hover:underline">
            Reset filter
          </Link>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {categories.map((c) => {
          const active = c.slug === kategori;
          return (
            <Link
              key={c.id}
              href={active ? "/" : `/?kategori=${c.slug}#produk`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors",
                active
                  ? "border-shopee bg-shopee-light text-shopee"
                  : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-900",
              )}
            >
              {c.name}
              {c._count.products > 0 ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                    active ? "bg-shopee text-white" : "bg-neutral-100 text-neutral-500",
                  )}
                >
                  {c._count.products}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </section>
  );

  const produkNode: ReactNode = (
    <section id="produk" className="mt-3 scroll-mt-28">
      <div className="rounded-xl border border-neutral-200/60 bg-white px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-800">
          {q
            ? `Hasil pencarian "${q}"`
            : kategori
              ? `Kategori: ${activeCategory?.name ?? kategori}`
              : "Rekomendasi Untuk Anda"}
        </h2>
        <p className="mt-0.5 text-[11px] text-neutral-400">
          {products.length} produk · harga grosir otomatis per jumlah
        </p>
      </div>

      {dbError ? (
        <div className="mt-3 rounded-xl border border-dashed border-neutral-300 bg-white p-6 text-sm text-neutral-600">
          <p className="font-medium text-neutral-800">Database belum terhubung</p>
          <p className="mt-1">
            Jalankan <code className="rounded bg-neutral-100 px-1">npm run db:push</code> lalu{" "}
            <code className="rounded bg-neutral-100 px-1">npm run db:seed</code> (atau impor
            katalog via <code className="rounded bg-neutral-100 px-1">/admin/impor</code>).
          </p>
        </div>
      ) : products.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-10 text-center text-sm text-neutral-500">
          <p className="text-4xl">🔍</p>
          <p className="mt-3 font-medium text-neutral-800">
            {isFiltered ? "Produk tidak ditemukan" : "Katalog masih kosong"}
          </p>
          <p className="mt-1 text-xs text-neutral-400">
            {isFiltered
              ? "Coba kata kunci lain atau reset filter."
              : "Impor file CSV dari ERP di /admin/impor atau jalankan seed demo."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {isFiltered ? (
              <Link
                href="/"
                className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                Lihat Semua Produk
              </Link>
            ) : (
              <Link
                href="/admin/impor"
                className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                Impor Katalog
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
          {cards.map(({ id, card }) => (
            <ProductCard key={id} product={card} />
          ))}
        </div>
      )}
    </section>
  );

  const testimoniNode: ReactNode = (
    <section className="mt-3 rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
      <h2 className="text-sm font-bold text-neutral-800">Apa Kata Pelanggan</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {home.testimonials.map((t, i) => (
          <figure
            key={`${t.name}-${i}`}
            className="flex flex-col rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-4"
          >
            <div className="text-xs tracking-widest text-amber-400" aria-label="5 dari 5 bintang">
              ★★★★★
            </div>
            <blockquote className="mt-2 flex-1 text-xs leading-relaxed text-neutral-600">
              &ldquo;{t.quote}&rdquo;
            </blockquote>
            <figcaption className="mt-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-shopee-light text-sm">
                🙂
              </span>
              <span>
                <span className="block text-xs font-bold text-neutral-800">{t.name}</span>
                <span className="block text-[11px] text-neutral-400">{t.role}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-neutral-400">
        Pelanggan kami: kafe, katering, event organizer, UMKM &amp; kantor di berbagai kota.
      </p>
    </section>
  );

  const lokasiNode: ReactNode = (
    <section className="mt-3 rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,420px)] md:items-center">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-neutral-800">Lokasi Toko</h2>
          {addressLines.length > 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              {addressLines.map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </p>
          ) : null}
          {profile.hours ? (
            <p className="mt-2 text-xs text-neutral-400">{profile.hours}</p>
          ) : null}
          {profile.mapsUrl ? (
            <a
              href={profile.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              Buka di Google Maps ↗
            </a>
          ) : null}
        </div>
        {profile.mapsEmbedUrl ? (
          <div className="overflow-hidden rounded-xl border border-neutral-200">
            <iframe
              src={profile.mapsEmbedUrl}
              title={`Lokasi ${profile.name}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              className="h-56 w-full border-0"
            />
          </div>
        ) : null}
      </div>
    </section>
  );

  const sectionNodes: Record<HomeSectionKey, ReactNode> = {
    hero: heroNode,
    trustStrip: trustStripNode,
    caraPesan: caraPesanNode,
    flashSale: flashSaleNode,
    kategori: kategoriNode,
    produk: produkNode,
    testimoni: testimoniNode,
    lokasi: lokasiNode,
  };

  return (
    <main className="mx-auto max-w-6xl px-3 py-3 sm:px-4 sm:py-4">
      {home.sections
        .filter((s) => isVisible(s.key))
        .map((s) => (
          <Fragment key={s.key}>{sectionNodes[s.key]}</Fragment>
        ))}
    </main>
  );
}
