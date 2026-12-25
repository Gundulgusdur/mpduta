import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { toggleBundleAction, deleteBundleAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { Badge } from "@/components/ui/badge";

// Daftar bundle membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ pesan?: string; galat?: string }>;
}

export default async function AdminBundlePage({ searchParams }: Props) {
  const { pesan, galat } = await searchParams;

  let bundles: {
    id: string;
    name: string;
    slug: string;
    price: unknown;
    isActive: boolean;
    items: { id: string; qty: number; product: { name: string }; variant: { name: string } | null }[];
  }[] = [];
  let dbError = false;

  try {
    bundles = await prisma.bundle.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        isActive: true,
        items: {
          select: {
            id: true,
            qty: true,
            product: { select: { name: true } },
            variant: { select: { name: true } },
          },
        },
      },
    });
  } catch {
    dbError = true;
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Paket & Bundle"
        description="Kombinasi produk dengan harga paket khusus yang tampil di beranda toko."
        actions={
          <Link
            href="/admin/bundle/baru"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            <AdminIcon name="plus" className="h-4 w-4" />
            Tambah Bundle
          </Link>
        }
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}
      {galat ? (
        <AdminBanner tone="error">
          {galat === "data"
            ? "Nama dan harga paket wajib valid."
            : galat === "item"
              ? "Tambahkan minimal satu produk dalam paket."
              : "Gagal menyimpan bundle — coba lagi."}
        </AdminBanner>
      ) : null}

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — daftar bundle belum bisa dimuat.</AdminBanner>
      ) : bundles.length === 0 ? (
        <div className="rounded-xl border border-neutral-200/80 bg-white p-8 text-center">
          <p className="text-sm text-neutral-500">Belum ada paket & bundle.</p>
          <Link
            href="/admin/bundle/baru"
            className="mt-2 inline-block text-xs font-semibold text-shopee hover:underline"
          >
            Buat bundle pertama
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {bundles.map((b) => (
            <div key={b.id} className="rounded-xl border border-neutral-200/80 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/admin/bundle/${b.id}`}
                    className="line-clamp-1 text-sm font-semibold text-neutral-900 hover:text-shopee"
                  >
                    {b.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    {b.items.length} jenis item · {b.items.reduce((s, it) => s + it.qty, 0)} pcs total
                  </p>
                </div>
                {b.isActive ? <Badge variant="success">Aktif</Badge> : <Badge variant="muted">Tersembunyi</Badge>}
              </div>
              <p className="mt-2 text-base font-bold tracking-tight text-neutral-900">
                {formatIDR(String(b.price))}
              </p>
              <ul className="mt-2 space-y-1 text-xs text-neutral-500">
                {b.items.slice(0, 4).map((it) => (
                  <li key={it.id} className="line-clamp-1">
                    {it.qty}× {it.product.name}
                    {it.variant ? ` (${it.variant.name})` : ""}
                  </li>
                ))}
                {b.items.length > 4 ? <li className="text-neutral-400">+{b.items.length - 4} item lain</li> : null}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-neutral-100 pt-2.5">
                <Link
                  href={`/admin/bundle/${b.id}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-neutral-200 px-2 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900"
                >
                  <AdminIcon name="edit" className="h-3.5 w-3.5" />
                  Edit
                </Link>
                <form action={toggleBundleAction}>
                  <input type="hidden" name="id" value={b.id} />
                  <SubmitButton variant="ghost" size="sm" className="h-7 px-2 text-xs font-medium" pendingText="…">
                    {b.isActive ? "Sembunyikan" : "Tampilkan"}
                  </SubmitButton>
                </form>
                <form action={deleteBundleAction} className="ml-auto">
                  <input type="hidden" name="id" value={b.id} />
                  <SubmitButton
                    variant="danger"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    confirm={`Hapus bundle "${b.name}"?`}
                    pendingText="…"
                  >
                    Hapus
                  </SubmitButton>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
