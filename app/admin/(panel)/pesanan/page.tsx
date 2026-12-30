import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminTabs } from "@/components/admin/tabs";
import { AdminPagination } from "@/components/admin/pagination";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { AdminButtonLink } from "@/components/admin/button-link";
import { AdminEmptyState } from "@/components/admin/empty-state";
import {
  AdminTableShell,
  AdminTable,
  AdminTableHead,
  AdminTableBody,
  AdminTh,
  AdminTr,
  AdminTd,
} from "@/components/admin/table";
import { AdminSearchInput, toolbarCls, toolbarSubmitCls, toolbarResetCls } from "@/components/admin/toolbar";
import { fieldSelectCls } from "@/components/admin/form-fields";

// Daftar pesanan membaca DB — blocking render.
export const instant = false;

const PAGE_SIZE = 25;

interface Props {
  searchParams: Promise<{
    status?: string;
    q?: string;
    dari?: string;
    sampai?: string;
    page?: string;
    pesan?: string;
  }>;
}

const TAB_STATUSES = [
  "semua",
  "PENDING_PAYMENT",
  "AWAITING_DESIGN",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
] as const;
type TabStatus = (typeof TAB_STATUSES)[number];

function parseDay(raw: string | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(`${raw}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseEndDay(raw: string | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(`${raw}T23:59:59.999`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default async function AdminPesananPage({ searchParams }: Props) {
  const sp = await searchParams;
  const status: TabStatus = (TAB_STATUSES as readonly string[]).includes(sp.status ?? "")
    ? (sp.status as TabStatus)
    : "semua";
  const q = (sp.q ?? "").trim();
  const dari = parseDay(sp.dari);
  const sampai = parseEndDay(sp.sampai);
  const page = Math.max(1, Number(sp.page ?? "1") || 1);

  const baseWhere: Prisma.OrderWhereInput = {
    ...(q
      ? {
          OR: [
            { number: { contains: q, mode: "insensitive" } },
            { trackingNumber: { contains: q, mode: "insensitive" } },
            { recipientPhone: { contains: q.replace(/\D/g, "") || q } },
            { customer: { name: { contains: q, mode: "insensitive" } } },
            { customer: { phone: { contains: q.replace(/\D/g, "") || q } } },
          ],
        }
      : {}),
    ...(dari || sampai
      ? { createdAt: { ...(dari ? { gte: dari } : {}), ...(sampai ? { lte: sampai } : {}) } }
      : {}),
  };

  const statusWhere: Prisma.OrderWhereInput =
    status === "semua" ? {} : { status: status as never };

  let orders: {
    id: string;
    number: string;
    status: string;
    grandTotal: unknown;
    createdAt: Date;
    trackingNumber: string | null;
    courierCode: string | null;
    customer: { name: string; phone: string };
    items: { productName: string; variantName: string | null; qty: number; sku: string }[];
  }[] = [];
  let counts: Record<string, number> = {};
  let total = 0;
  let dbError = false;

  try {
    const [rows, groups, filteredTotal] = await Promise.all([
      prisma.order.findMany({
        where: { AND: [baseWhere, statusWhere] },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          number: true,
          status: true,
          grandTotal: true,
          createdAt: true,
          trackingNumber: true,
          courierCode: true,
          customer: { select: { name: true, phone: true } },
          items: {
            select: { productName: true, variantName: true, qty: true, sku: true },
          },
        },
      }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true }, where: baseWhere }),
      prisma.order.count({ where: { AND: [baseWhere, statusWhere] } }),
    ]);
    orders = rows;
    counts = Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
    total = filteredTotal;
  } catch {
    dbError = true;
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const current: Record<string, string | undefined> = {
    status: status !== "semua" ? status : undefined,
    q: q || undefined,
    dari: sp.dari || undefined,
    sampai: sp.sampai || undefined,
    page: page > 1 ? String(page) : undefined,
  };

  function hrefWith(over: Record<string, string | undefined>): string {
    const params = new URLSearchParams();
    const merged = { ...current, ...over };
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v);
    }
    const s = params.toString();
    return s ? `/admin/pesanan?${s}` : "/admin/pesanan";
  }

  const tabs = TAB_STATUSES.map((s) => ({
    href: hrefWith({ status: s === "semua" ? undefined : s, page: undefined }),
    label: s === "semua" ? "Semua" : ORDER_STATUS_LABEL[s] ?? s,
    count: s === "semua" ? Object.values(counts).reduce((a, b) => a + b, 0) : counts[s] ?? 0,
    active: status === s,
  }));

  const exportHref = (() => {
    const params = new URLSearchParams();
    if (status !== "semua") params.set("status", status);
    if (q) params.set("q", q);
    if (sp.dari) params.set("dari", sp.dari);
    if (sp.sampai) params.set("sampai", sp.sampai);
    const s = params.toString();
    return `/api/admin/ekspor-pesanan${s ? `?${s}` : ""}`;
  })();

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pesanan"
        description="Kelola pesanan masuk — konfirmasi desain, produksi, kirim, hingga klaim."
        actions={
          <AdminButtonLink href={exportHref} icon="download">
            Ekspor CSV
          </AdminButtonLink>
        }
      />

      {sp.pesan ? <AdminBanner tone="success">{sp.pesan}</AdminBanner> : null}

      <AdminTabs tabs={tabs} />

      <form className={toolbarCls}>
        {status !== "semua" ? <input type="hidden" name="status" value={status} /> : null}
        <AdminSearchInput
          defaultValue={q}
          placeholder="No. pesanan / resi / nama / WA…"
          ariaLabel="Cari pesanan"
        />
        <label className="flex items-center gap-1.5 text-xs text-neutral-500">
          Dari
          <input
            type="date"
            name="dari"
            defaultValue={sp.dari ?? ""}
            aria-label="Tanggal mulai"
            className={fieldSelectCls}
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-neutral-500">
          s.d.
          <input
            type="date"
            name="sampai"
            defaultValue={sp.sampai ?? ""}
            aria-label="Tanggal akhir"
            className={fieldSelectCls}
          />
        </label>
        <button type="submit" className={toolbarSubmitCls}>
          Terapkan
        </button>
        {q || sp.dari || sp.sampai || status !== "semua" ? (
          <Link href="/admin/pesanan" className={toolbarResetCls}>
            Reset
          </Link>
        ) : null}
      </form>

      {dbError ? (
        <AdminBanner tone="warning">
          Database belum terhubung — jalankan <code className="rounded bg-amber-100 px-1">npm run db:push</code>.
        </AdminBanner>
      ) : orders.length === 0 ? (
        <AdminEmptyState title="Tidak ada pesanan pada filter ini." />
      ) : (
        <AdminTableShell>
          <AdminTable minWidth={900}>
            <AdminTableHead>
              <AdminTh>Pesanan</AdminTh>
              <AdminTh>Pelanggan</AdminTh>
              <AdminTh>Item</AdminTh>
              <AdminTh>Status</AdminTh>
              <AdminTh>Kirim</AdminTh>
              <AdminTh align="right">Total</AdminTh>
              <AdminTh align="right">Aksi</AdminTh>
            </AdminTableHead>
            <AdminTableBody>
              {orders.map((o) => (
                <AdminTr key={o.id}>
                  <AdminTd className="align-top">
                    <Link href={`/admin/pesanan/${o.id}`} className="font-semibold text-neutral-900 hover:text-shopee">
                      {o.number}
                    </Link>
                    <span className="block text-[11px] text-neutral-400">
                      {o.createdAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}
                    </span>
                  </AdminTd>
                  <AdminTd className="align-top">
                    <p className="text-neutral-800">{o.customer.name}</p>
                    <p className="text-[11px] text-neutral-400">+{o.customer.phone}</p>
                  </AdminTd>
                  <AdminTd className="max-w-64 align-top text-[11px] text-neutral-500">
                    {o.items
                      .map((i) => `${i.sku}${i.variantName ? ` (${i.variantName})` : ""} ×${i.qty}`)
                      .join(", ")}
                  </AdminTd>
                  <AdminTd className="align-top">
                    <OrderStatusBadge status={o.status} />
                  </AdminTd>
                  <AdminTd className="align-top text-[11px] text-neutral-500">
                    {o.trackingNumber ? (
                      <>
                        <span className="font-medium text-neutral-700">{o.courierCode ?? "Kurir"}</span>
                        <span className="block font-mono">{o.trackingNumber}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </AdminTd>
                  <AdminTd className="text-right align-top font-semibold text-neutral-900">
                    {formatIDR(String(o.grandTotal))}
                  </AdminTd>
                  <AdminTd className="text-right align-top">
                    <AdminButtonLink href={`/admin/pesanan/${o.id}`} size="xs" icon="chevron-right">
                      Detail
                    </AdminButtonLink>
                  </AdminTd>
                </AdminTr>
              ))}
            </AdminTableBody>
          </AdminTable>
        </AdminTableShell>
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
