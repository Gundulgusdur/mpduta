import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { toggleProductActiveAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminTabs } from "@/components/admin/tabs";
import { AdminPagination } from "@/components/admin/pagination";
import { ProductBulkBar } from "@/components/admin/product-bulk-bar";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { Badge } from "@/components/ui/badge";

// Daftar produk membaca DB — blocking render.
export const instant = false;

const PAGE_SIZE = 20;

interface Props {
  searchParams: Promise<{
    q?: string;
    status?: string;
    kategori?: string;
    stok?: string;
    urut?: string;
    page?: string;
    pesan?: string;
    galat?: string;
  }>;
}

const STATUSES = ["semua", "aktif", "nonaktif", "belum"] as const;
type StatusKey = (typeof STATUSES)[number];

const STOKS = ["semua", "aman", "menipis", "habis"] as const;
type StokKey = (typeof STOKS)[number];

const URUTAN = ["terbaru", "beranda", "nama", "harga-asc", "harga-desc", "stok-asc"] as const;
type UrutKey = (typeof URUTAN)[number];

const GALAT: Record<string, string> = {
  "pilih-produk": "Pilih minimal satu produk terlebih dahulu.",
  persen: "Isi persentase penyesuaian harga (mis. 10 atau -5).",
  aksi: "Pilih aksi massal terlebih dahulu.",
};

export default async function AdminProdukPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status: StatusKey = (STATUSES as readonly string[]).includes(sp.status ?? "")
    ? (sp.status as StatusKey)
    : "semua";
  const kategori = (sp.kategori ?? "").trim();
  const stok: StokKey = (STOKS as readonly string[]).includes(sp.stok ?? "")
    ? (sp.stok as StokKey)
    : "semua";
  const urut: UrutKey = (URUTAN as readonly string[]).includes(sp.urut ?? "")
    ? (sp.urut as UrutKey)
    : "terbaru";
  const page = Math.max(1, Number(sp.page ?? "1") || 1);

  const baseWhere: Prisma.ProductWhereInput = {
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { sku: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(kategori ? { categoryId: kategori } : {}),
  };

  const statusWhere: Prisma.ProductWhereInput =
    status === "aktif"
      ? { isActive: true }
      : status === "nonaktif"
        ? { isActive: false }
        : status === "belum"
          ? { basePrice: { lte: 0 } }
          : {};

  const stokWhere: Prisma.ProductWhereInput =
    stok === "menipis"
      ? { stock: { gt: 0, lte: 5 } }
      : stok === "habis"
        ? { stock: { lte: 0 } }
        : stok === "aman"
          ? { stock: { gt: 5 } }
          : {};

  const orderBy:
    | Prisma.ProductOrderByWithRelationInput
    | Prisma.ProductOrderByWithRelationInput[] =
    urut === "nama"
      ? { name: "asc" }
      : urut === "harga-asc"
        ? { basePrice: "asc" }
        : urut === "harga-desc"
          ? { basePrice: "desc" }
          : urut === "stok-asc"
            ? { stock: "asc" }
            : urut === "beranda"
              ? [{ sortOrder: "desc" }, { createdAt: "desc" }]
              : { createdAt: "desc" };

  let products: {
    id: string;
    sku: string;
    name: string;
    slug: string;
    basePrice: unknown;
    stock: number;
    isActive: boolean;
    showInHome: boolean;
    sortOrder: number;
    isPreOrder: boolean;
    unitLabel: string | null;
    category: { name: string } | null;
    images: { url: string }[];
  }[] = [];
  let categories: { id: string; name: string }[] = [];
  let counts = { semua: 0, aktif: 0, nonaktif: 0, belum: 0 };
  let total = 0;
  let dbError = false;

  try {
    const [rows, cats, cAll, cAktif, cNonaktif, cBelum, filteredTotal] = await Promise.all([
      prisma.product.findMany({
        where: { AND: [baseWhere, statusWhere, stokWhere] },
        orderBy,
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          sku: true,
          name: true,
          slug: true,
          basePrice: true,
          stock: true,
          isActive: true,
          showInHome: true,
          sortOrder: true,
          isPreOrder: true,
          unitLabel: true,
          category: { select: { name: true } },
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        },
      }),
      prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.product.count({ where: baseWhere }),
      prisma.product.count({ where: { AND: [baseWhere, { isActive: true }] } }),
      prisma.product.count({ where: { AND: [baseWhere, { isActive: false }] } }),
      prisma.product.count({ where: { AND: [baseWhere, { basePrice: { lte: 0 } }] } }),
      prisma.product.count({ where: { AND: [baseWhere, statusWhere, stokWhere] } }),
    ]);
    products = rows;
    categories = cats;
    counts = { semua: cAll, aktif: cAktif, nonaktif: cNonaktif, belum: cBelum };
    total = filteredTotal;
  } catch {
    dbError = true;
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Helper URL: mempertahankan filter lain, mengganti yang disebut.
  const current: Record<string, string | undefined> = {
    q: q || undefined,
    status: status !== "semua" ? status : undefined,
    kategori: kategori || undefined,
    stok: stok !== "semua" ? stok : undefined,
    urut: urut !== "terbaru" ? urut : undefined,
    page: page > 1 ? String(page) : undefined,
  };

  function hrefWith(over: Record<string, string | undefined>): string {
    const params = new URLSearchParams();
    const merged = { ...current, ...over };
    for (const [k, v] of Object.entries(merged)) {
      if (v && v !== "semua") params.set(k, v);
    }
    const s = params.toString();
    return s ? `/admin/produk?${s}` : "/admin/produk";
  }

  const backUrl = hrefWith({});

  const tabs = [
    { key: "semua", label: "Semua", count: counts.semua },
    { key: "aktif", label: "Aktif", count: counts.aktif },
    { key: "nonaktif", label: "Tersembunyi", count: counts.nonaktif },
    { key: "belum", label: "Belum siap tayang", count: counts.belum },
  ].map((t) => ({
    href: hrefWith({ status: t.key === "semua" ? undefined : t.key, page: undefined }),
    label: t.label,
    count: t.count,
    active: status === t.key,
  }));

  const selectCls =
    "h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm text-neutral-700 outline-none focus:border-shopee";

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Kelola Produk"
        description={`${counts.semua} produk · sunting harga, stok, varian, tier, foto & status tampil`}
        actions={
          <>
            <Link
              href="/api/admin/isi-harga"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300 hover:text-neutral-900"
              title="Isi harga & stok contoh untuk produk ERP yang belum berharga"
            >
              <AdminIcon name="wallet" className="h-4 w-4" />
              Isi Harga Contoh
            </Link>
            <Link
              href="/admin/impor"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300 hover:text-neutral-900"
            >
              <AdminIcon name="import" className="h-4 w-4" />
              Impor dari ERP
            </Link>
            <Link
              href="/admin/produk/tambah"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              <AdminIcon name="plus" className="h-4 w-4" />
              Tambah Produk
            </Link>
          </>
        }
      />

      {sp.pesan ? <AdminBanner tone="success">{sp.pesan}</AdminBanner> : null}
      {sp.galat ? (
        <AdminBanner tone="error">{GALAT[sp.galat] ?? "Aksi gagal — coba lagi."}</AdminBanner>
      ) : null}

      <AdminTabs tabs={tabs} />

      {/* Filter */}
      <form className="flex flex-wrap items-center gap-2">
        {status !== "semua" ? <input type="hidden" name="status" value={status} /> : null}
        <input
          name="q"
          defaultValue={q}
          placeholder="Cari nama / SKU…"
          aria-label="Cari produk"
          className="h-9 w-52 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none placeholder:text-neutral-400 focus:border-shopee"
        />
        <select name="kategori" defaultValue={kategori} aria-label="Filter kategori" className={selectCls}>
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="stok" defaultValue={stok} aria-label="Filter stok" className={selectCls}>
          <option value="semua">Semua stok</option>
          <option value="aman">Stok aman (&gt;5)</option>
          <option value="menipis">Menipis (1–5)</option>
          <option value="habis">Habis (0)</option>
        </select>
        <select name="urut" defaultValue={urut} aria-label="Urutkan" className={selectCls}>
          <option value="terbaru">Terbaru</option>
          <option value="beranda">Urutan beranda</option>
          <option value="nama">Nama A–Z</option>
          <option value="harga-asc">Harga terendah</option>
          <option value="harga-desc">Harga tertinggi</option>
          <option value="stok-asc">Stok tersedikit</option>
        </select>
        <button
          type="submit"
          className="h-9 rounded-lg bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          Terapkan
        </button>
        {q || status !== "semua" || kategori || stok !== "semua" || urut !== "terbaru" ? (
          <Link href="/admin/produk" className="text-xs font-medium text-neutral-400 hover:text-shopee">
            Reset filter
          </Link>
        ) : null}
      </form>

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — daftar produk belum bisa dimuat.</AdminBanner>
      ) : (
        <>
          <ProductBulkBar categories={categories} back={backUrl} />

          {products.length === 0 ? (
            <div className="rounded-xl border border-neutral-200/80 bg-white p-8 text-center">
              <p className="text-sm text-neutral-500">Tidak ada produk yang cocok dengan filter.</p>
              <Link
                href="/admin/produk"
                className="mt-2 inline-block text-xs font-semibold text-shopee hover:underline"
              >
                Reset filter
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-neutral-200/80 bg-white">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 text-left text-[11px] uppercase tracking-wide text-neutral-400">
                    <th className="w-9 px-3 py-2.5" />
                    <th className="px-3 py-2.5 font-medium">Produk</th>
                    <th className="px-3 py-2.5 font-medium">Kategori</th>
                    <th className="px-3 py-2.5 text-right font-medium">Harga</th>
                    <th className="px-3 py-2.5 text-right font-medium">Stok</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const price = Number(p.basePrice);
                    return (
                      <tr
                        key={p.id}
                        className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/60"
                      >
                        <td className="px-3 py-2.5 align-top">
                          <input
                            type="checkbox"
                            name="ids"
                            value={p.id}
                            form="bulk-form"
                            aria-label={`Pilih ${p.name}`}
                            className="mt-1 h-4 w-4 accent-[#d9480f]"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-100 bg-neutral-50 text-neutral-300">
                              {p.images[0] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={p.images[0].url}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <AdminIcon name="image" className="h-4 w-4" />
                              )}
                            </span>
                            <span className="min-w-0">
                              <Link
                                href={`/admin/produk/${p.id}`}
                                className="line-clamp-1 max-w-72 font-medium text-neutral-900 hover:text-shopee"
                              >
                                {p.name}
                              </Link>
                              <span className="block font-mono text-[11px] text-neutral-400">
                                {p.sku}
                              </span>
                              {p.isActive && (!p.showInHome || p.sortOrder > 0) ? (
                                <span className="mt-0.5 flex flex-wrap gap-1">
                                  {p.isActive && !p.showInHome ? (
                                    <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-500">
                                      Tidak di beranda
                                    </span>
                                  ) : null}
                                  {p.sortOrder > 0 ? (
                                    <span className="rounded-full bg-shopee-light px-1.5 py-0.5 text-[10px] font-medium text-shopee">
                                      Urutan {p.sortOrder}
                                    </span>
                                  ) : null}
                                </span>
                              ) : null}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-neutral-500">
                          {p.category?.name ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className={
                              price > 0 ? "font-semibold text-neutral-900" : "font-semibold text-amber-600"
                            }
                          >
                            {price > 0 ? formatIDR(price) : "Belum ada harga"}
                          </span>
                          {p.unitLabel ? (
                            <span className="block text-[10px] text-neutral-400">/{p.unitLabel}</span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className={
                              p.stock <= 0
                                ? "font-semibold text-red-500"
                                : p.stock <= 5
                                  ? "font-semibold text-amber-600"
                                  : "text-neutral-700"
                            }
                          >
                            {p.stock}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {p.isActive ? (
                              <Badge variant="success">Aktif</Badge>
                            ) : (
                              <Badge variant="muted">Tersembunyi</Badge>
                            )}
                            {price <= 0 ? <Badge variant="warning">Harga 0</Badge> : null}
                            {p.isPreOrder ? <Badge variant="info">PO</Badge> : null}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/admin/produk/${p.id}`}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-neutral-200 px-2 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900"
                            >
                              <AdminIcon name="edit" className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                            <form action={toggleProductActiveAction}>
                              <input type="hidden" name="id" value={p.id} />
                              <input type="hidden" name="active" value={p.isActive ? "0" : "1"} />
                              <SubmitButton
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs font-medium"
                                pendingText="…"
                              >
                                {p.isActive ? "Sembunyikan" : "Tampilkan"}
                              </SubmitButton>
                            </form>
                            {p.isActive ? (
                              <Link
                                href={`/produk/${p.slug}`}
                                target="_blank"
                                aria-label={`Lihat ${p.name} di toko`}
                                title="Lihat di toko"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
                              >
                                <AdminIcon name="external" className="h-3.5 w-3.5" />
                              </Link>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <AdminPagination
            page={page}
            totalPages={totalPages}
            buildHref={(p) => hrefWith({ page: p > 1 ? String(p) : undefined })}
          />
        </>
      )}
    </div>
  );
}
