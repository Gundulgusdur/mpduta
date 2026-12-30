import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { duplicateProductAction } from "@/lib/admin/actions";
import { ProductEditForm, type EditProduct } from "@/components/admin/product-edit-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminButtonLink } from "@/components/admin/button-link";
import { AdminIcon } from "@/components/admin/icons";
import { SubmitButton } from "@/components/admin/submit-button";

// Halaman edit membaca DB — blocking render.
export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tersimpan?: string; galat?: string; duplikat?: string }>;
}

const GALAT: Record<string, string> = {
  simpan: "Gagal menyimpan perubahan — coba lagi.",
  blob: "Upload file butuh BLOB_READ_WRITE_TOKEN di lingkungan ini. Tambahkan foto lewat URL atau isi token Vercel Blob.",
  foto: "File harus berupa gambar maksimal 5 MB per file.",
  "foto-banyak": "Maksimal 6 file per simpan.",
  upload: "Upload ke Vercel Blob gagal — coba lagi.",
};

export default async function AdminProdukEditPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { tersimpan, galat, duplikat } = await searchParams;

  let product: EditProduct | null = null;
  let categories: { id: string; name: string }[] = [];

  try {
    const [row, cats] = await Promise.all([
      prisma.product.findUnique({
        where: { id },
        include: {
          variants: { orderBy: { name: "asc" }, include: { priceTiers: true } },
          priceTiers: true,
          images: { where: { variantId: null }, orderBy: { position: "asc" } },
        },
      }),
      prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    ]);
    categories = cats;
    if (row) {
      product = {
        id: row.id,
        sku: row.sku,
        slug: row.slug,
        name: row.name,
        description: row.description,
        basePrice: Number(row.basePrice),
        unitLabel: row.unitLabel ?? "pcs",
        isPreOrder: row.isPreOrder,
        leadTimeDays: row.leadTimeDays,
        stock: row.stock,
        isActive: row.isActive,
        showInHome: row.showInHome,
        sortOrder: row.sortOrder,
        categoryId: row.categoryId,
        variants: row.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          name: v.name,
          stock: v.stock,
          priceOverride: v.priceOverride !== null ? Number(v.priceOverride) : null,
          tiers: v.priceTiers
            .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }))
            .sort((a, b) => a.minQty - b.minQty),
        })),
        tiers: row.priceTiers
          .filter((t) => !t.variantId)
          .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }))
          .sort((a, b) => a.minQty - b.minQty),
        images: row.images.map((i) => ({ url: i.url })),
      };
    }
  } catch {
    // DB belum siap
  }

  if (!product) notFound();

  const uploadEnabled = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  const checks = [
    { ok: product.basePrice > 0, label: "Harga dasar terisi" },
    { ok: product.images.length > 0, label: "Minimal 1 foto" },
    { ok: Boolean(product.description), label: "Deskripsi" },
    { ok: Boolean(product.categoryId), label: "Kategori" },
    { ok: product.isActive, label: "Tampil di toko" },
  ];

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={product.name}
        description={
          <span className="font-mono text-xs">
            {product.sku} · /produk/{product.slug}
          </span>
        }
        back={{ href: "/admin/produk", label: "Daftar produk" }}
        actions={
          <>
            <form action={duplicateProductAction}>
              <input type="hidden" name="id" value={product.id} />
              <SubmitButton
                variant="outline"
                size="md"
                pendingText="Menduplikat…"
                confirm="Duplikat produk ini? Salinan dibuat tersembunyi dari toko."
                title="Duplikat produk — salin varian, tier & foto"
              >
                <AdminIcon name="copy" className="h-3.5 w-3.5" />
                Duplikat
              </SubmitButton>
            </form>
            {product.isActive ? (
              <AdminButtonLink href={`/produk/${product.slug}`} target="_blank" iconRight="external">
                Lihat di toko
              </AdminButtonLink>
            ) : (
              <span className="inline-flex h-9 items-center rounded-lg bg-neutral-100 px-3.5 text-xs font-semibold text-neutral-500">
                Tersembunyi dari toko
              </span>
            )}
          </>
        }
      />

      {galat ? (
        <AdminBanner tone="error">
          {GALAT[galat] ?? "Gagal menyimpan perubahan — coba lagi."}
        </AdminBanner>
      ) : null}

      {duplikat === "1" ? (
        <AdminBanner tone="success">
          Duplikat berhasil — salinan dibuat <strong>tersembunyi dari toko</strong>. Lengkapi
          harga, stok &amp; foto, lalu aktifkan lewat checkbox <em>Tampilkan di toko</em>.
        </AdminBanner>
      ) : null}

      {/* Checklist kesiapan tayang */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-neutral-200/80 bg-white px-3 py-2.5">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
          Kesiapan tayang
        </span>
        {checks.map((c) => (
          <span
            key={c.label}
            className={
              c.ok
                ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                : "inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"
            }
          >
            <AdminIcon name={c.ok ? "check" : "alert"} className="h-3 w-3" />
            {c.label}
          </span>
        ))}
      </div>

      <ProductEditForm
        product={product}
        categories={categories}
        saved={tersimpan === "1" && duplikat !== "1"}
        uploadEnabled={uploadEnabled}
      />
    </div>
  );
}
