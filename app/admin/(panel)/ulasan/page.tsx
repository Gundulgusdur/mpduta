import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { deleteReviewAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";

// Daftar ulasan membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ pesan?: string }>;
}

export default async function AdminUlasanPage({ searchParams }: Props) {
  const { pesan } = await searchParams;

  let reviews: {
    id: string;
    rating: number;
    body: string | null;
    createdAt: Date;
    product: { name: string; slug: string } | null;
    order: { number: string };
    customer: { name: string; phone: string };
  }[] = [];
  let dbError = false;

  try {
    reviews = await prisma.review.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        product: { select: { name: true, slug: true } },
        order: { select: { number: true } },
        customer: { select: { name: true, phone: true } },
      },
    });
  } catch {
    dbError = true;
  }

  const avg = reviews.length
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Ulasan Pelanggan"
        description="Ulasan terverifikasi per pesanan — tampil di halaman produk & kartu beranda."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}

      <section className="rounded-xl border border-neutral-200/80 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-neutral-900">
            Semua Ulasan <span className="font-normal text-neutral-400">({reviews.length})</span>
          </h2>
          {reviews.length > 0 ? (
            <span className="text-xs text-neutral-500">
              Rata-rata ★ {avg.toFixed(1)}
            </span>
          ) : null}
        </div>

        {dbError ? (
          <p className="px-4 py-8 text-center text-sm text-neutral-500">Database belum terhubung.</p>
        ) : reviews.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-neutral-400">
            Belum ada ulasan. Catat ulasan dari halaman detail pesanan (menu Pesanan).
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {reviews.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-neutral-800">
                      {r.product ? (
                        <Link href={`/produk/${r.product.slug}`} className="hover:text-shopee">
                          {r.product.name}
                        </Link>
                      ) : (
                        "Produk"
                      )}
                    </span>
                    <span className="text-amber-500">★ {r.rating}</span>
                    <span className="text-neutral-400">· {r.order.number}</span>
                    <span className="text-neutral-400">
                      · {r.customer.name || r.customer.phone}
                    </span>
                    <span className="text-neutral-300">
                      · {r.createdAt.toLocaleDateString("id-ID")}
                    </span>
                  </div>
                  {r.body ? (
                    <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">{r.body}</p>
                  ) : null}
                </div>
                <form action={deleteReviewAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="orderId" value="" />
                  <SubmitButton size="sm" variant="danger" confirm="Hapus ulasan ini?">
                    Hapus
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
