import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
} from "@/lib/admin/actions";
import { prisma } from "@/lib/prisma";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminCard } from "@/components/admin/card";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { fieldInputCls } from "@/components/admin/form-fields";
import { cn } from "@/lib/utils";

// Daftar kategori membaca DB — blocking render.
export const instant = false;

const GALAT: Record<string, string> = {
  nama: "Nama kategori wajib diisi.",
  "masih-dipakai": "Kategori masih berisi produk — pindahkan produknya dulu sebelum menghapus.",
  simpan: "Gagal menyimpan kategori — coba lagi.",
};

interface Props {
  searchParams: Promise<{ pesan?: string; galat?: string }>;
}

export default async function AdminKategoriPage({ searchParams }: Props) {
  const { pesan, galat } = await searchParams;

  let categories: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    sortOrder: number;
    _count: { products: number };
  }[] = [];
  let dbError = false;

  try {
    categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        isActive: true,
        sortOrder: true,
        _count: { select: { products: true } },
      },
    });
  } catch {
    dbError = true;
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Kategori Produk"
        description="Kelompokkan produk agar mudah dicari pembeli di beranda toko."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}
      {galat ? (
        <AdminBanner tone="error">
          {GALAT[galat] ?? "Aksi gagal — coba lagi."}
        </AdminBanner>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <AdminCard
          header={{
            title: (
              <>
                Semua Kategori{" "}
                <span className="font-normal text-neutral-400">({categories.length})</span>
              </>
            ),
            description: (
              <>
                Ubah nama langsung di kolom lalu klik Simpan. Slug URL tidak berubah. Kolom{" "}
                <strong>Tampil</strong> &amp; <strong>prioritas</strong> mengatur kategori yang muncul
                di beranda (angka besar tampil lebih dulu).
              </>
            ),
          }}
          padded={false}
        >
          {dbError ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-400">
              Database belum terhubung.
            </p>
          ) : categories.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-400">
              Belum ada kategori. Tambahkan kategori pertama di panel kanan.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {categories.map((c) => (
                <li
                  key={c.id}
                  className={cn(
                    "flex flex-wrap items-center gap-2 px-4 py-2.5",
                    !c.isActive && "opacity-55",
                  )}
                >
                  <form action={renameCategoryAction} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input
                      name="name"
                      defaultValue={c.name}
                      required
                      aria-label={`Nama kategori ${c.name}`}
                      className="h-8 min-w-0 flex-1 basis-40 rounded-lg border border-neutral-200 bg-white px-2 text-sm text-neutral-900 outline-none focus:border-shopee"
                    />
                    <span className="hidden font-mono text-[11px] text-neutral-400 md:inline">
                      /{c.slug}
                    </span>
                    <label
                      className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-500"
                      title="Tampilkan kategori ini di beranda"
                    >
                      <input
                        type="checkbox"
                        name="isActive"
                        defaultChecked={c.isActive}
                        className="h-3.5 w-3.5 accent-[#d9480f]"
                      />
                      Tampil
                    </label>
                    <input
                      type="number"
                      name="sortOrder"
                      min={0}
                      defaultValue={c.sortOrder}
                      aria-label={`Prioritas kategori ${c.name}`}
                      title="Prioritas tampil di beranda — angka besar lebih dulu"
                      className="h-8 w-16 rounded-lg border border-neutral-200 bg-white px-2 text-xs text-neutral-700 outline-none focus:border-shopee"
                    />
                    <SubmitButton size="sm" variant="outline" pendingText="…">
                      Simpan
                    </SubmitButton>
                  </form>
                  <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-500">
                    {c._count.products} produk
                  </span>
                  <form action={deleteCategoryAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <SubmitButton
                      size="sm"
                      variant="danger"
                      confirm={`Hapus kategori "${c.name}"? Tindakan ini tidak bisa dibatalkan.`}
                      pendingText="…"
                    >
                      Hapus
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard
          header={{ title: "Tambah Kategori", description: "Slug dibuat otomatis dari nama." }}
          bodyClassName="sm:p-4"
        >
          <form action={createCategoryAction} className="space-y-2.5">
            <input
              name="name"
              required
              placeholder="Mis. Cup Plastik"
              aria-label="Nama kategori baru"
              className={fieldInputCls}
            />
            <SubmitButton className="w-full" pendingText="Menambahkan…">
              <AdminIcon name="plus" className="h-4 w-4" />
              Tambah Kategori
            </SubmitButton>
          </form>
        </AdminCard>
      </div>
    </div>
  );
}
