import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { createProductAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";

// Form tambah butuh daftar kategori dari DB — blocking render.
export const instant = false;

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

const GALAT: Record<string, string> = {
  nama: "Nama produk wajib diisi.",
  sku: "SKU sudah dipakai produk lain — gunakan SKU berbeda atau kosongkan untuk dibuat otomatis.",
  simpan: "Gagal menyimpan produk — coba lagi.",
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
        description="Produk manual baru — SKU kosong akan dibuat otomatis (DS-MNL-xxx)."
        back={{ href: "/admin/produk", label: "Daftar produk" }}
      />

      {galat ? (
        <AdminBanner tone="error" className="mb-4">
          {GALAT[galat] ?? "Gagal menambahkan produk — coba lagi."}
        </AdminBanner>
      ) : null}

      <form action={createProductAction} className="space-y-4">
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Informasi Dasar</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="name">
                Nama produk *
              </label>
              <input id="name" name="name" required placeholder="Mis. Cup Plastik Sablon 16oz" className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="categoryId">
                Kategori
              </label>
              <select id="categoryId" name="categoryId" defaultValue="" className={inputCls}>
                <option value="">— Tanpa kategori —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="sku">
                SKU (opsional)
              </label>
              <input
                id="sku"
                name="sku"
                placeholder="Kosongkan = otomatis DS-MNL-001"
                className={`${inputCls} font-mono uppercase`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="description">
                Deskripsi
              </label>
              <textarea
                id="description"
                name="description"
                rows={3}
                className="min-h-20 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
                placeholder="Bahan, ukuran, catatan sablon…"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Harga & Stok</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className={labelCls} htmlFor="basePrice">
                Harga dasar (Rp) *
              </label>
              <input
                id="basePrice"
                name="basePrice"
                type="number"
                min={0}
                step={1}
                required
                defaultValue={0}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="unitLabel">
                Satuan
              </label>
              <input id="unitLabel" name="unitLabel" defaultValue="pcs" className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="stock">
                Stok
              </label>
              <input id="stock" name="stock" type="number" min={0} defaultValue={0} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="leadTimeDays">
                Lead time (hari)
              </label>
              <input id="leadTimeDays" name="leadTimeDays" type="number" min={0} placeholder="—" className={inputCls} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input type="checkbox" name="isPreOrder" className="h-4 w-4 accent-[#d9480f]" />
              Pre-order (pakai lead time di atas)
            </label>
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 accent-[#d9480f]" />
              Langsung tampilkan di toko
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Foto Utama (opsional)</h2>
          <label className={labelCls} htmlFor="imageUrl">
            URL gambar
          </label>
          <input
            id="imageUrl"
            name="imageUrl"
            type="url"
            placeholder="https://…/foto.jpg"
            className={inputCls}
          />
          <p className="mt-2 text-[11px] text-neutral-400">
            Upload file & foto tambahan bisa dilakukan setelah produk tersimpan (halaman edit).
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton pendingText="Menyimpan…">Simpan &amp; Lanjut Edit</SubmitButton>
          <Link
            href="/admin/produk"
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800"
          >
            Batal
          </Link>
        </div>
      </form>
    </div>
  );
}
