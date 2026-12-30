import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getStoreProfile } from "@/lib/admin/settings";
import { getCustomerSession } from "@/lib/customer-session";
import { loyaltyTier } from "@/lib/loyalty";
import { midtransMode } from "@/lib/midtrans";
import { CustomerBadge } from "@/components/shop/customer-badge";
import { customerLoginAction, clearCustomerAction } from "@/lib/customer/actions";
import { PayButton } from "@/components/shop/pay-button";
import { TransferButton } from "@/components/shop/transfer-button";

// Daftar pesanan membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ status?: string; galat?: string }>;
}

const TABS = [
  { key: "semua", label: "Semua" },
  { key: "belum-bayar", label: "Belum Bayar" },
  { key: "dikemas", label: "Dikemas" },
  { key: "dikirim", label: "Dikirim" },
  { key: "selesai", label: "Selesai" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const GROUP_STATUSES: Record<Exclude<TabKey, "semua">, OrderStatus[]> = {
  "belum-bayar": ["PENDING_PAYMENT"],
  dikemas: ["AWAITING_DESIGN", "IN_PRODUCTION"],
  dikirim: ["SHIPPED", "DELIVERED"],
  selesai: ["COMPLETED"],
};

function statusTone(status: string): "orange" | "green" | "muted" {
  if (status === "PENDING_PAYMENT") return "orange";
  if (status === "COMPLETED") return "green";
  if (status === "CANCELLED" || status === "REFUNDED") return "muted";
  return "orange";
}

export default async function PesananPage({ searchParams }: Props) {
  const sp = await searchParams;
  const rawTab = sp.status ?? "semua";
  const galat = sp.galat ?? "";
  const activeTab: TabKey = TABS.some((t) => t.key === rawTab)
    ? (rawTab as TabKey)
    : "semua";

  let orders: {
    id: string;
    number: string;
    status: string;
    grandTotal: unknown;
    createdAt: Date;
    courierCode: string | null;
    courierService: string | null;
    trackingNumber: string | null;
    claimDeadlineAt: Date | null;
    shippingMethod: { name: string } | null;
    payments: { method: string; status: string }[];
    items: { productName: string; variantName: string | null; qty: number }[];
  }[] = [];
  let counts: Record<string, number> = {};
  let dbError = false;
  let loyalty = { orderCount: 0, totalSpend: 0 };

  const session = await getCustomerSession();

  try {
    const whereStatus =
      activeTab === "semua" ? undefined : GROUP_STATUSES[activeTab];
    // Sesi pelanggan → hanya pesanan milik nomor WhatsApp ini; tanpa sesi list dikosongkan.
    if (session) {
      const scope = { customerId: session.id };

      const [orderRows, grouped, stats] = await Promise.all([
        prisma.order.findMany({
          where: { ...scope, ...(whereStatus ? { status: { in: whereStatus } } : {}) },
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            items: { select: { productName: true, variantName: true, qty: true } },
            shippingMethod: { select: { name: true } },
            payments: { select: { method: true, status: true } },
          },
        }),
        prisma.order.groupBy({ by: ["status"], _count: { _all: true }, where: scope }),
        prisma.order.aggregate({
          where: { customerId: session.id, status: { notIn: ["CANCELLED", "REFUNDED"] } },
          _count: { _all: true },
          _sum: { grandTotal: true },
        }),
      ]);
      orders = orderRows;
      counts = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
      loyalty = {
        orderCount: stats._count._all ?? 0,
        totalSpend: Number(stats._sum.grandTotal ?? 0),
      };
    }
  } catch {
    dbError = true;
  }

  const tier = loyaltyTier(loyalty.orderCount, loyalty.totalSpend);

  const countFor = (tab: TabKey): number => {
    if (tab === "semua") return Object.values(counts).reduce((a, b) => a + b, 0);
    return (GROUP_STATUSES[tab] ?? []).reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  };

  const profile = await getStoreProfile();
  // Gateway belum production → transfer bank 0% ditampilkan lebih dulu.
  const gatewayLive = midtransMode() === "live";

  return (
    <main className="mx-auto max-w-4xl px-3 py-3 sm:px-4 sm:py-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200/60 bg-white px-4 py-3">
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-neutral-900">Pesanan Saya</h1>
          {session ? (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
              <span className="max-w-[16ch] truncate font-medium text-neutral-700">
                {session.name}
              </span>
              <CustomerBadge tier={tier} />
              <span>
                · {loyalty.orderCount} pesanan · total {formatIDR(String(loyalty.totalSpend))}
              </span>
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] text-neutral-400">
              {dbError
                ? "Daftar pesanan per pelanggan."
                : "Masuk dengan nomor WhatsApp untuk melihat pesanan kamu."}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {session ? (
            <form action={clearCustomerAction}>
              <button
                type="submit"
                className="rounded-xl border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-500 transition-colors hover:border-shopee hover:text-shopee"
              >
                Ganti nomor
              </button>
            </form>
          ) : null}
          <Link
            href="/#produk"
            className="rounded-xl border border-shopee px-3 py-1.5 text-xs font-medium text-shopee transition-colors hover:bg-shopee-light"
          >
            Belanja Lagi
          </Link>
        </div>
      </div>

      {/* Masuk / lacak — sesi belum ada */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {session ? null : (
          <form
            action={customerLoginAction}
            className="rounded-xl border border-neutral-200/60 bg-white p-4"
          >
            <h2 className="text-sm font-semibold text-neutral-900">Masuk dengan nomor WhatsApp</h2>
            <p className="mt-0.5 text-[11px] text-neutral-400">
              Nomor yang dipakai saat checkout — pesanan kamu muncul di perangkat ini.
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                name="phone"
                inputMode="tel"
                placeholder="08xxxxxxxxxx"
                aria-label="Nomor WhatsApp"
                className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
              />
              <button
                type="submit"
                className="h-9 shrink-0 rounded-lg bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
              >
                Lihat pesanan
              </button>
            </div>
            {galat === "nomor" ? (
              <p className="mt-1.5 text-xs text-red-600">Nomor WhatsApp tidak valid.</p>
            ) : null}
            {galat === "belum-ada" ? (
              <p className="mt-1.5 text-xs text-red-600">
                Belum ada pesanan dengan nomor itu — periksa kembali nomor WhatsApp-nya.
              </p>
            ) : null}
          </form>
        )}

        <form
          action="/pesanan/sukses"
          method="get"
          className={cn(
            "rounded-xl border border-neutral-200/60 bg-white p-4",
            session ? "sm:col-span-2" : "",
          )}
        >
          <h2 className="text-sm font-semibold text-neutral-900">Lacak nomor pesanan</h2>
          <p className="mt-0.5 text-[11px] text-neutral-400">
            Masukkan nomor DSC-… — terbuka bila nomornya cocok dengan pesanan.
          </p>
          <div className="mt-2.5 flex gap-2">
            <input
              name="no"
              required
              placeholder="DSC-20261227-0001"
              aria-label="Nomor pesanan"
              className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 font-mono text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
            />
            <button
              type="submit"
              className="h-9 shrink-0 rounded-lg border border-shopee px-3.5 text-xs font-semibold text-shopee transition-colors hover:bg-shopee-light"
            >
              Lacak
            </button>
          </div>
        </form>
      </div>

      {/* Tab status */}
      <div className="no-scrollbar mt-3 flex overflow-x-auto rounded-xl border border-neutral-200/60 bg-white">
        {TABS.map((tab) => {
          const active = tab.key === activeTab;
          const href = tab.key === "semua" ? "/pesanan" : `/pesanan?status=${tab.key}`;
          const n = countFor(tab.key);
          return (
            <Link
              key={tab.key}
              href={href}
              className={cn(
                "relative shrink-0 border-b-2 px-4 py-3 text-sm transition-colors",
                active
                  ? "border-shopee font-semibold text-shopee"
                  : "border-transparent text-neutral-600 hover:text-shopee",
              )}
            >
              {tab.label}
              {!dbError && n > 0 ? (
                <span
                  className={cn(
                    "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                    active ? "bg-shopee text-white" : "bg-neutral-100 text-neutral-500",
                  )}
                >
                  {n}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {dbError ? (
        <div className="mt-3 rounded-xl border border-dashed border-neutral-300 bg-white p-6 text-sm text-neutral-600">
          Database belum terhubung. Jalankan{" "}
          <code className="rounded bg-neutral-200 px-1">npm run db:push</code> lalu{" "}
          <code className="rounded bg-neutral-200 px-1">npm run db:seed</code>.
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-3 rounded-xl border border-neutral-200/60 bg-white px-6 py-12 text-center">
          <p className="text-4xl">📦</p>
          <p className="mt-3 text-sm font-medium text-neutral-800">
            {session
              ? activeTab === "semua"
                ? "Belum ada pesanan untuk nomor WhatsApp ini"
                : `Tidak ada pesanan berstatus "${TABS.find((t) => t.key === activeTab)?.label}"`
              : activeTab === "semua"
                ? "Belum ada pesanan di perangkat ini"
                : `Tidak ada pesanan berstatus "${TABS.find((t) => t.key === activeTab)?.label}"`}
          </p>
          <p className="mt-1 text-xs text-neutral-400">
            {session
              ? "Pesanan yang kamu buat akan muncul di sini."
              : "Masuk dengan nomor WhatsApp di atas, atau lacak memakai nomor pesanan."}
          </p>
          <Link
            href="/#produk"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-ink px-5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            Mulai Belanja
          </Link>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {orders.map((o) => {
            const tone = statusTone(o.status);
            return (
              <article key={o.id} className="overflow-hidden rounded-xl border border-neutral-200/60 bg-white">
                {/* Header kartu */}
                <div
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-2.5",
                    tone === "orange" && "bg-shopee-soft",
                    tone === "green" && "bg-[#f1faf8]",
                  )}
                >
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <span className="font-semibold text-neutral-800">{o.number}</span>
                    <span className="text-neutral-300">·</span>
                    <span>{o.createdAt.toLocaleDateString("id-ID")}</span>
                  </div>
                  <span
                    className={cn(
                      "text-xs font-semibold",
                      tone === "orange" && "text-shopee",
                      tone === "green" && "text-success",
                      tone === "muted" && "text-neutral-400",
                    )}
                  >
                    {ORDER_STATUS_LABEL[o.status] ?? o.status}
                  </span>
                </div>

                {/* Isi pesanan */}
                <div className="space-y-2 px-4 py-3">
                  {o.items.map((it, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-neutral-800">{it.productName}</p>
                        <p className="text-xs text-neutral-400">
                          {it.variantName ? `${it.variantName} · ` : ""}
                          {it.qty} barang
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pengiriman & masa klaim */}
                {o.trackingNumber || o.shippingMethod || o.status === "DELIVERED" ? (
                  <div className="space-y-1.5 border-t border-neutral-100 px-4 py-2.5 text-xs">
                    {o.shippingMethod || o.courierCode ? (
                      <p className="text-neutral-500">
                        Kurir:{" "}
                        <span className="font-medium text-neutral-700">
                          {o.shippingMethod?.name ??
                            [o.courierCode?.toUpperCase(), o.courierService].filter(Boolean).join(" — ")}
                        </span>
                        {o.trackingNumber ? (
                          <>
                            {" · "}Resi{" "}
                            <span className="font-mono font-semibold text-neutral-800">
                              {o.trackingNumber}
                            </span>
                          </>
                        ) : null}
                      </p>
                    ) : null}
                    {o.status === "DELIVERED" && o.claimDeadlineAt && o.claimDeadlineAt > new Date() ? (
                      <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                        Masa klaim 3×24 jam sampai{" "}
                        {o.claimDeadlineAt.toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                        })}
                        .{o.trackingNumber ? "" : " Resi dikirim admin via WhatsApp."}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {/* Aksi bayar — hanya pesanan belum dibayar */}
                {o.status === "PENDING_PAYMENT" ? (
                  <div className="border-t border-neutral-100 px-4 py-3">
                    <p className="text-[11px] font-medium text-neutral-500">
                      Bayar untuk memproses pesanan (batas 24 jam):
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {gatewayLive ? (
                        <>
                          <PayButton
                            orderNumber={o.number}
                            label="Bayar Online"
                            className="[&>button]:h-9 [&>button]:px-4 [&>button]:text-xs"
                          />
                          <TransferButton
                            orderNumber={o.number}
                            bankName={profile.bankName}
                            bankAccount={profile.bankAccount}
                            amount={formatIDR(String(o.grandTotal))}
                            className="[&>button]:h-9 [&>button]:px-4 [&>button]:text-xs"
                          />
                        </>
                      ) : (
                        <>
                          <TransferButton
                            orderNumber={o.number}
                            bankName={profile.bankName}
                            bankAccount={profile.bankAccount}
                            amount={formatIDR(String(o.grandTotal))}
                            className="[&>button]:h-9 [&>button]:px-4 [&>button]:text-xs"
                          />
                          <PayButton
                            orderNumber={o.number}
                            label="Bayar Online"
                            className="[&>button]:h-9 [&>button]:px-4 [&>button]:text-xs"
                          />
                        </>
                      )}
                    </div>
                  </div>
                ) : null}

                {/* Footer total */}
                <div className="flex items-center justify-end gap-2 border-t border-neutral-100 px-4 py-2.5 text-sm">
                  <span className="text-xs text-neutral-500">Total Pesanan:</span>
                  <span className="text-base font-bold text-shopee">
                    {formatIDR(String(o.grandTotal))}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
