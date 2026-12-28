import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminPagination } from "@/components/admin/pagination";
import { AdminTabs } from "@/components/admin/tabs";
import { Badge } from "@/components/ui/badge";
import { AdminIcon } from "@/components/admin/icons";
import { LOYALTY_TIER_LABEL, loyaltyTier } from "@/lib/loyalty";

// Daftar pelanggan membaca DB — blocking render.
export const instant = false;

const PAGE_SIZE = 25;

interface Props {
  searchParams: Promise<{ q?: string; segmen?: string; page?: string }>;
}

type Segmen = "semua" | "baru" | "repeat" | "loyal";

const SEGMENT_LABEL: Record<Segmen, string> = {
  semua: "Semua",
  baru: LOYALTY_TIER_LABEL.BARU,
  repeat: LOYALTY_TIER_LABEL.REPEAT,
  loyal: LOYALTY_TIER_LABEL.LOYAL,
};

/** Segmen pelanggan memakai aturan yang sama dengan badge di storefront. */
function segmenOf(orderCount: number, totalSpend: number): Segmen {
  const tier = loyaltyTier(orderCount, totalSpend);
  return tier === "LOYAL" ? "loyal" : tier === "REPEAT" ? "repeat" : "baru";
}

export default async function AdminPelangganPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const segmen: Segmen = (["semua", "baru", "repeat", "loyal"] as const).includes(
    (sp.segmen ?? "") as Segmen,
  )
    ? ((sp.segmen ?? "semua") as Segmen)
    : "semua";
  const page = Math.max(1, Number(sp.page ?? "1") || 1);

  const where: Prisma.CustomerWhereInput = {
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { phone: { contains: q.replace(/\D/g, "") || q } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  let customers: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    createdAt: Date;
    _count: { orders: number };
    orders: { grandTotal: unknown; createdAt: Date }[];
  }[] = [];
  let total = 0;
  let dbError = false;

  try {
    const [rows, count] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          createdAt: true,
          _count: { select: { orders: true } },
          orders: {
            orderBy: { createdAt: "desc" },
            take: 20,
            select: { grandTotal: true, createdAt: true },
          },
        },
      }),
      prisma.customer.count({ where }),
    ]);
    customers = rows;
    total = count;
  } catch {
    dbError = true;
  }

  const enriched = customers.map((c) => {
    const spend = c.orders.reduce((s, o) => s + Number(o.grandTotal), 0);
    return { ...c, spend, segmen: segmenOf(c._count.orders, spend) };
  });
  const visible = segmen === "semua" ? enriched : enriched.filter((c) => c.segmen === segmen);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function hrefWith(over: Record<string, string | undefined>): string {
    const params = new URLSearchParams();
    const merged = {
      q: q || undefined,
      segmen: segmen !== "semua" ? segmen : undefined,
      page: page > 1 ? String(page) : undefined,
      ...over,
    };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    const s = params.toString();
    return s ? `/admin/pelanggan?${s}` : "/admin/pelanggan";
  }

  const counts = { semua: total };

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pelanggan"
        description={`${total} pelanggan — data dari pesanan (nomor WhatsApp adalah identitas utama).`}
      />

      <AdminTabs
        tabs={(["semua", "baru", "repeat", "loyal"] as Segmen[]).map((s) => ({
          href: hrefWith({ segmen: s === "semua" ? undefined : s, page: undefined }),
          label: SEGMENT_LABEL[s],
          count: s === "semua" ? counts.semua : undefined,
          active: segmen === s,
        }))}
      />

      <form className="flex flex-wrap items-center gap-2">
        {segmen !== "semua" ? <input type="hidden" name="segmen" value={segmen} /> : null}
        <input
          name="q"
          defaultValue={q}
          placeholder="Cari nama / nomor WA…"
          aria-label="Cari pelanggan"
          className="h-9 w-56 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none placeholder:text-neutral-400 focus:border-shopee"
        />
        <button
          type="submit"
          className="h-9 rounded-lg bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          Cari
        </button>
        {q || segmen !== "semua" ? (
          <Link href="/admin/pelanggan" className="text-xs font-medium text-neutral-400 hover:text-shopee">
            Reset
          </Link>
        ) : null}
      </form>

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — daftar pelanggan belum bisa dimuat.</AdminBanner>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-neutral-200/80 bg-white p-8 text-center">
          <p className="text-sm text-neutral-500">
            {segmen === "semua"
              ? "Belum ada pelanggan — data muncul otomatis saat ada pesanan masuk."
              : "Tidak ada pelanggan pada segmen ini."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200/80 bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-neutral-100 text-left text-[11px] uppercase tracking-wide text-neutral-400">
                <th className="px-3 py-2.5 font-medium">Pelanggan</th>
                <th className="px-3 py-2.5 font-medium">Order</th>
                <th className="px-3 py-2.5 text-right font-medium">Total Belanja</th>
                <th className="px-3 py-2.5 font-medium">Order Terakhir</th>
                <th className="px-3 py-2.5 font-medium">Segmen</th>
                <th className="px-3 py-2.5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id} className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/60">
                  <td className="px-3 py-2.5">
                    <Link href={`/admin/pelanggan/${c.id}`} className="font-medium text-neutral-900 hover:text-shopee">
                      {c.name}
                    </Link>
                    <span className="block font-mono text-[11px] text-neutral-400">+{c.phone}</span>
                  </td>
                  <td className="px-3 py-2.5 text-neutral-700">{c._count.orders}</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-neutral-900">
                    {formatIDR(c.spend)}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-neutral-500">
                    {c.orders[0]
                      ? c.orders[0].createdAt.toLocaleDateString("id-ID", { dateStyle: "medium" })
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge
                      variant={c.segmen === "loyal" ? "success" : c.segmen === "repeat" ? "info" : "muted"}
                    >
                      {SEGMENT_LABEL[c.segmen]}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <a
                        href={`https://wa.me/${c.phone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Chat ${c.name}`}
                        title="Chat WhatsApp"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                      >
                        <AdminIcon name="chat" className="h-3.5 w-3.5" />
                      </a>
                      <Link
                        href={`/admin/pelanggan/${c.id}`}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-neutral-200 px-2 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900"
                      >
                        Detail
                        <AdminIcon name="chevron-right" className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!dbError ? (
        <AdminPagination
          page={page}
          totalPages={totalPages}
          buildHref={(p) => hrefWith({ page: p > 1 ? String(p) : undefined })}
        />
      ) : null}
    </div>
  );
}
