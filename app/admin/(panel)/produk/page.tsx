import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { toggleProductActiveAction } from "@/lib/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

// Daftar produk membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ q?: string; status?: string; kategori?: string }>;
}

export default async function AdminProdukPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status = sp.status === "aktif" || sp.status === "nonaktif" ? sp.status : "semua";

  let products: {
    id: string;
    sku: string;
    name: string;
    slug: string;
    basePrice: unknown;
    stock: number;
    isActive: boolean;
    unitLabel: string | null;
    category: { name: string } | null;
  }[] = [];
  let categories: { id: string; name: string }[] = [];
  let dbError = false;

  try {
    const [rows, cats] = await Promise.all([
      prisma.product.findMany({
        where: {
          ...(q
            ? {
                OR: [
                  { name: { contains: q, mode: "insensitive" as const } },
                  { sku: { contains: q, mode: "insensitive" as const } },
                ],
              }
            : {}),
          ...(status === "aktif" ? { isActive: true } : status === "nonaktif" ? { isActive: false } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: {
          id: true,
          sku: true,
          name: true,
          slug: true,
          basePrice: true,
          stock: true,
          isActive: true,
          unitLabel: true,
          category: { select: { name: true } },
        },
      }),
      prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    ]);
    products = rows;
    categories = cats;
  } catch {
    dbError = true;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-bold text-neutral-900">Kelola Produk</h1>
          <p className="text-xs text-neutral-400">
            {products.length} produk · sunting harga, stok, varian, tier & status tampil
          </p>
        </div>
        <Link
          href="/admin/impor"
          className="rounded-xl border border-shopee px-3 py-1.5 text-xs font-semibold text-shopee transition-colors hover:bg-shopee-light"
        >
          + Impor dari ERP
        </Link>
      </div>

      {/* Filter */}
      <form className="flex flex-wrap items-center gap-2">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Cari nama / SKU…"
          className="h-9 w-56"
          aria-label="Cari produk"
        />
        <select
          name="status"
          defaultValue={status}
          className="h-9 rounded-xl border border-neutral-300 bg-white px-2 text-sm outline-none focus:border-shopee"
          aria-label="Filter status"
        >
          <option value="semua">Semua status</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Tersembunyi</option>
        </select>
        <button
          type="submit"
          className="h-9 rounded-xl bg-shopee px-4 text-xs font-semibold text-white transition-colors hover:bg-shopee-dark"
        >
          Filter
        </button>
        {q || status !== "semua" ? (
          <Link href="/admin/produk" className="text-xs text-neutral-400 hover:text-shopee">
            Reset
          </Link>
        ) : null}
      </form>

      {dbError ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 text-sm text-neutral-500">
          Database belum terhubung.
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-neutral-200/60 bg-white p-6 text-center text-sm text-neutral-500">
          Tidak ada produk yang cocok dengan filter.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 text-left text-xs uppercase tracking-wide text-neutral-400">
                <th className="px-3 py-2.5 font-medium">SKU</th>
                <th className="px-3 py-2.5 font-medium">Nama</th>
                <th className="px-3 py-2.5 font-medium">Kategori</th>
                <th className="px-3 py-2.5 text-right font-medium">Harga</th>
                <th className="px-3 py-2.5 text-right font-medium">Stok</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/60">
                  <td className="px-3 py-2 font-mono text-xs text-neutral-500">{p.sku}</td>
                  <td className="max-w-72 px-3 py-2">
                    <Link href={`/admin/produk/${p.id}`} className="line-clamp-1 font-medium text-neutral-800 hover:text-shopee">
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-xs text-neutral-500">{p.category?.name ?? "—"}</td>
                  <td className="px-3 py-2 text-right font-medium text-shopee">
                    {formatIDR(Number(p.basePrice))}
                  </td>
                  <td className="px-3 py-2 text-right text-neutral-700">{p.stock}</td>
                  <td className="px-3 py-2">
                    {p.isActive ? (
                      <Badge variant="success">Aktif</Badge>
                    ) : (
                      <Badge variant="muted">Tersembunyi</Badge>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/admin/produk/${p.id}`}
                        className="rounded-xl border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-600 transition-colors hover:border-shopee hover:text-shopee"
                      >
                        Edit
                      </Link>
                      <form action={toggleProductActiveAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="active" value={p.isActive ? "0" : "1"} />
                        <button
                          type="submit"
                          className="rounded-xl px-2 py-1 text-xs font-medium text-neutral-400 transition-colors hover:bg-shopee-light hover:text-shopee"
                          title={p.isActive ? "Sembunyikan dari toko" : "Tampilkan di toko"}
                        >
                          {p.isActive ? "Sembunyikan" : "Tampilkan"}
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {categories.length > 0 ? (
        <p className="text-xs text-neutral-400">
          {categories.length} kategori: {categories.map((c) => c.name).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
