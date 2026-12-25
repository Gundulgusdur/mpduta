import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProductEditForm, type EditProduct } from "@/components/admin/product-edit-form";

// Halaman edit membaca DB — blocking render.
export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tersimpan?: string }>;
}

export default async function AdminProdukEditPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { tersimpan } = await searchParams;

  let product: EditProduct | null = null;
  let categories: { id: string; name: string }[] = [];

  try {
    const [row, cats] = await Promise.all([
      prisma.product.findUnique({
        where: { id },
        include: {
          variants: { orderBy: { name: "asc" } },
          priceTiers: true,
          images: { orderBy: { position: "asc" } },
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
        categoryId: row.categoryId,
        variants: row.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          name: v.name,
          stock: v.stock,
          priceOverride: v.priceOverride !== null ? Number(v.priceOverride) : null,
        })),
        tiers: row.priceTiers
          .filter((t) => !t.variantId)
          .map((t) => ({ minQty: t.minQty, pricePerUnit: Number(t.pricePerUnit) }))
          .sort((a, b) => a.minQty - b.minQty),
        images: row.images.map((i) => ({ id: i.id, url: i.url })),
      };
    }
  } catch {
    // DB belum siap
  }

  if (!product) notFound();

  return (
    <div className="space-y-4">
      <h1 className="text-base font-bold text-neutral-900">Edit Produk</h1>
      <ProductEditForm product={product} categories={categories} saved={tersimpan === "1"} />
    </div>
  );
}
