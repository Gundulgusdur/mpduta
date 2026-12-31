import { prisma } from "@/lib/prisma";
import { ProductCreateForm } from "@/components/admin/product-create-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";

// Form tambah butuh daftar kategori dari DB — blocking render.
export const instant = false;

const GALAT: Record<string, string> = {
  nama: "Nama produk wajib diisi.",
  sku: "SKU sudah dipakai produk lain — gunakan SKU berbeda atau kosongkan untuk dibuat otomatis.",
  simpan: "Gagal menyimpan produk — coba lagi.",
  foto: "File harus berupa gambar maksimal 5 MB per file.",
  "foto-banyak": "Maksimal 6 file per simpan.",
  upload: "Gagal memproses gambar — coba file gambar lain (JPG/PNG/WebP).",
};

interface Props {
  searchParams: Promise<{ galat?: string }>;
}

export default async function AdminProdukTambahPage({ searchParams }: Props) {
  const { galat } = await searchParams;
  let categories: { id: string; name: string }[] = [];
  try {
    categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
  } catch {
    // DB belum siap — form tetap tampil tanpa kategori
  }

  return (
    <div>
      <AdminPageHeader
        title="Tambah Produk"
        description="Satu langkah lengkap: info dasar, harga, varian, tier grosir & foto — SKU kosong dibuat otomatis (DS-MNL-xxx)."
        back={{ href: "/admin/produk", label: "Daftar produk" }}
      />

      {galat ? (
        <AdminBanner tone="error" className="mb-4">
          {GALAT[galat] ?? "Gagal menambahkan produk — coba lagi."}
        </AdminBanner>
      ) : null}

      <ProductCreateForm categories={categories} />
    </div>
  );
}
