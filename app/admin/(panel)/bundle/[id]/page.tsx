import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { BundleForm, type BundleProductOption, type BundleEditData } from "@/components/admin/bundle-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";

// Halaman edit bundle membaca DB — blocking render.
export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tersimpan?: string; galat?: string }>;
}

export default async function AdminBundleEditPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { tersimpan, galat } = await searchParams;

  let bundle: BundleEditData | null = null;
  let products: BundleProductOption[] = [];

  try {
    const [row, prods] = await Promise.all([
      prisma.bundle.findUnique({
        where: { id },
        include: { items: true },
      }),
      prisma.product.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          sku: true,
          variants: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
        },
      }),
    ]);
    products = prods;
    if (row) {
      bundle = {
        id: row.id,
        name: row.name,
        description: row.description,
        price: Number(row.price),
        isActive: row.isActive,
        items: row.items.map((it) => ({
          productId: it.productId,
          variantId: it.variantId,
          qty: it.qty,
        })),
      };
    }
  } catch {
    // DB belum siap
  }

  if (!bundle) notFound();

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={bundle.name}
        description="Sunting isi dan harga paket."
        back={{ href: "/admin/bundle", label: "Daftar bundle" }}
      />
      {galat ? (
        <AdminBanner tone="error">
          {galat === "item"
            ? "Tambahkan minimal satu produk dalam paket."
            : "Gagal menyimpan bundle — coba lagi."}
        </AdminBanner>
      ) : null}
      <BundleForm bundle={bundle} products={products} saved={tersimpan === "1"} />
    </div>
  );
}
