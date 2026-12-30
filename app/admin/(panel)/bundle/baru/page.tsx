import { prisma } from "@/lib/prisma";
import { BundleForm, type BundleProductOption } from "@/components/admin/bundle-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";

// Form bundle butuh daftar produk dari DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ galat?: string }>;
}

export default async function AdminBundleBaruPage({ searchParams }: Props) {
  const { galat } = await searchParams;
  let products: BundleProductOption[] = [];
  try {
    products = await prisma.product.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        sku: true,
        variants: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
      },
    });
  } catch {
    // DB belum siap
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Tambah Bundle"
        description="Buat paket hemat berisi beberapa produk sekaligus."
        back={{ href: "/admin/bundle", label: "Daftar bundle" }}
      />
      {galat ? (
        <AdminBanner tone="error">
          {galat === "item"
            ? "Tambahkan minimal satu produk dalam paket."
            : "Nama dan harga paket wajib valid."}
        </AdminBanner>
      ) : null}
      <BundleForm
        bundle={{ id: null, name: "", description: null, price: 0, isActive: true, items: [] }}
        products={products}
      />
    </div>
  );
}
