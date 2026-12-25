import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR, COMPLAINT_TYPE_LABEL } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminTabs } from "@/components/admin/tabs";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";

// Halaman klaim membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ status?: string; pesan?: string }>;
}

const TABS = [
  { key: "open", label: "Perlu Ditindaklanjuti" },
  { key: "INFO_REQUESTED", label: "Menunggu Info" },
  { key: "done", label: "Selesai/Ditolak" },
  { key: "semua", label: "Semua" },
] as const;

function statusBadge(status: string) {
  return status === "OPEN" || status === "INFO_REQUESTED" ? (
    <Badge variant="warning">{status === "OPEN" ? "Terbuka" : "Minta Info"}</Badge>
  ) : status === "RESOLVED" || status === "APPROVED" ? (
    <Badge variant="success">{status === "APPROVED" ? "Disetujui" : "Selesai"}</Badge>
  ) : (
    <Badge variant="muted">{status === "REJECTED" ? "Ditolak" : status}</Badge>
  );
}

export default async function AdminKlaimPage({ searchParams }: Props) {
  const { status = "open", pesan } = await searchParams;
  const tab = TABS.some((t) => t.key === status) ? status : "open";

  let complaints: {
    id: string;
    type: string;
    status: string;
    reason: string;
    resolutionNote: string | null;
    evidence: unknown;
    createdAt: Date;
    order: {
      id: string;
      number: string;
      status: string;
      grandTotal: unknown;
      customer: { name: string; phone: string };
      items: { productName: string; variantName: string | null; qty: number }[];
    };
  }[] = [];
  let counts: Record<string, number> = {};
  let dbError = false;

  try {
    const [rows, open, info, done] = await Promise.all([
      prisma.complaint.findMany({
        where:
          tab === "open"
            ? { status: "OPEN" }
            : tab === "INFO_REQUESTED"
              ? { status: "INFO_REQUESTED" }
              : tab === "done"
                ? { status: { in: ["RESOLVED", "APPROVED", "REJECTED"] } }
                : {},
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          order: {
            include: {
              customer: { select: { name: true, phone: true } },
              items: { select: { productName: true, variantName: true, qty: true } },
            },
          },
        },
      }),
      prisma.complaint.count({ where: { status: "OPEN" } }),
      prisma.complaint.count({ where: { status: "INFO_REQUESTED" } }),
      prisma.complaint.count({ where: { status: { in: ["RESOLVED", "APPROVED", "REJECTED"] } } }),
    ]);
    complaints = rows;
    counts = { open, INFO_REQUESTED: info, done, semua: open + info + done };
  } catch {
    dbError = true;
  }

  const section = "rounded-xl border border-neutral-200/80 bg-white";

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Klaim & Komplain"
        description="Pantau masa klaim 3×24 jam setelah paket diterima — kurang, rusak, atau salah kirim."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}

      <AdminTabs
        tabs={TABS.map((t) => ({
          href: t.key === "open" ? "/admin/klaim" : `/admin/klaim?status=${t.key}`,
          label: t.label,
          count: counts[t.key] ?? 0,
          active: tab === t.key,
        }))}
      />

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — daftar klaim belum bisa dimuat.</AdminBanner>
      ) : complaints.length === 0 ? (
        <div className={`${section} p-8 text-center`}>
          <p className="text-sm text-neutral-500">
            {tab === "open" || tab === "INFO_REQUESTED"
              ? "Tidak ada klaim yang perlu ditindaklanjuti. 🎉"
              : "Belum ada klaim pada tab ini."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <article key={c.id} className={`${section} p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/pesanan/${c.order.id}`}
                      className="font-mono text-sm font-semibold text-neutral-900 hover:text-shopee"
                    >
                      {c.order.number}
                    </Link>
                    <Badge variant="default">{COMPLAINT_TYPE_LABEL[c.type] ?? c.type}</Badge>
                    {statusBadge(c.status)}
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    {c.order.customer.name} · +{c.order.customer.phone} ·{" "}
                    {c.createdAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <div className="text-right">
                  <OrderStatusBadge status={c.order.status} />
                  <p className="mt-1 text-xs font-semibold text-neutral-800">
                    {formatIDR(String(c.order.grandTotal))}
                  </p>
                </div>
              </div>

              <p className="mt-2.5 rounded-lg bg-neutral-50 px-3 py-2 text-[13px] leading-relaxed text-neutral-700">
                {c.reason}
              </p>

              {c.order.items.length > 0 ? (
                <p className="mt-1.5 text-[11px] text-neutral-400">
                  Item:{" "}
                  {c.order.items
                    .map((i) => `${i.qty}× ${i.productName}${i.variantName ? ` (${i.variantName})` : ""}`)
                    .join(", ")}
                </p>
              ) : null}

              {c.resolutionNote ? (
                <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">
                  Penyelesaian: {c.resolutionNote}
                </p>
              ) : null}

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-2.5">
                <Link
                  href={`/admin/pesanan/${c.order.id}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-neutral-200 px-2 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900"
                >
                  Buka pesanan
                </Link>
                <Link
                  href={`https://wa.me/${c.order.customer.phone}`}
                  target="_blank"
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  Hubungi via WA
                </Link>
                <span className="ml-auto text-[11px] text-neutral-400">
                  Tangani dari halaman pesanan → bagian Klaim/Komplain.
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
