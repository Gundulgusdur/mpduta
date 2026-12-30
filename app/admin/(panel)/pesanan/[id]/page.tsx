import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL, COMPLAINT_TYPE_LABEL, paymentMethodLabel, waLink } from "@/lib/format";
import {
  saveOrderAction,
  markPaidAction,
  addOrderNoteAction,
  deleteOrderNoteAction,
  resolveComplaintAction,
  saveReviewAction,
  deleteReviewAction,
} from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { OrderStepper } from "@/components/admin/order-stepper";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { WaTemplates } from "@/components/admin/wa-templates";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminCard } from "@/components/admin/card";
import { AdminActionBar } from "@/components/admin/action-bar";
import { AdminButtonLink } from "@/components/admin/button-link";
import {
  fieldInputCls,
  fieldSelectCls,
  fieldTextareaCls,
  fieldLabelCls,
} from "@/components/admin/form-fields";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

// Detail pesanan membaca DB — blocking render.
export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pesan?: string; galat?: string }>;
}

const GALAT: Record<string, string> = {
  simpan: "Gagal menyimpan perubahan — coba lagi.",
  resi: "Isi nomor resi / kurir dulu sebelum menandai dikirim.",
};

function fmt(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default async function AdminPesananDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { pesan, galat } = await searchParams;

  let order: Awaited<ReturnType<typeof loadOrder>> | null = null;

  async function loadOrder() {
    return prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: true,
        payments: { orderBy: { createdAt: "desc" } },
        complaints: { orderBy: { createdAt: "desc" } },
        notes: { orderBy: { createdAt: "desc" } },
        events: { orderBy: { occurredAt: "desc" } },
        reviews: {
          orderBy: { createdAt: "desc" },
          include: { product: { select: { name: true } } },
        },
        voucher: true,
        shippingMethod: true,
      },
    });
  }

  try {
    order = await loadOrder();
  } catch {
    order = null;
  }
  if (!order) notFound();

  // Opsi produk untuk form ulasan (unik per produk dalam pesanan).
  const productOptions = [
    ...new Map(
      order.items
        .filter((i) => i.productId)
        .map((i) => [i.productId as string, i.productName] as [string, string]),
    ).entries(),
  ];

  const status = order.status;
  const totalQty = order.items.reduce((s, i) => s + i.qty, 0);
  const claimOpen = order.claimDeadlineAt && order.claimDeadlineAt > new Date();
  const leadDays = order.items.reduce((m, i) => Math.max(m, i.leadTimeDays ?? 0), 0);

  const waMessages = [
    {
      label: "Konfirmasi pesanan masuk",
      message: `Halo ${order.customer.name} 👋 Terima kasih sudah order di Duta Sablon Cup.\n\nPesanan ${order.number} (${totalQty} pcs) sudah kami terima dan menunggu pembayaran. Batas bayar 24 jam ya.\n\nTotal: ${formatIDR(String(order.grandTotal))}`,
    },
    {
      label: "Desain / logo via WA",
      message: `Halo ${order.customer.name} 👋 Pesanan ${order.number} sedang kami siapkan. Untuk logo/desain cup-nya, boleh kirim file desain atau detail teksnya ke sini ya — nanti kami kirim proof-nya dulu sebelum produksi.`,
    },
    {
      label: "Desain disepakati → produksi",
      message: `Terima kasih 🙌 Desain untuk pesanan ${order.number} sudah kami terima dan masuk antrian produksi. Estimasi selesai ± ${leadDays || 3} hari kerja. Kami kabari lagi saat dikirim.`,
    },
    {
      label: "Pesanan dikirim",
      message: `Halo ${order.customer.name} 👋 Pesanan ${order.number} sudah dikirim${
        order.courierCode ? ` via ${order.courierCode.toUpperCase()}` : ""
      }${order.trackingNumber ? ` — resi: ${order.trackingNumber}` : ""}. Silakan cek berkala ya, dan kabari kami bila ada yang kurang/rusak (klaim 3×24 jam setelah diterima).`,
    },
    {
      label: "Pengingat klaim 3×24 jam",
      message: `Halo ${order.customer.name} 👋 Pesanan ${order.number} statusnya sudah diterima. Bila ada yang kurang/rusak/salah kirim, kabari kami dalam 3×24 jam ya (foto/video bantu proses cepat).`,
    },
    {
      label: "Pesanan selesai",
      message: `Halo ${order.customer.name} 👋 Pesanan ${order.number} selesai. Terima kasih sudah order di Duta Sablon Cup! Kalau puas, boleh titip review atau order ulang — harga grosir tetap sama. 🙏`,
    },
  ];

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={order.number}
        description={`${fmt(order.createdAt)} · ${totalQty} pcs · update terakhir ${fmt(order.updatedAt)}`}
        back={{ href: "/admin/pesanan", label: "Daftar pesanan" }}
        actions={
          <>
            <OrderStatusBadge status={order.status} />
            <AdminButtonLink href={`/admin/pesanan/${order.id}/cetak`} target="_blank" icon="print">
              Cetak Faktur
            </AdminButtonLink>
            <AdminButtonLink
              href={`/admin/pesanan/${order.id}/label`}
              target="_blank"
              variant="primary"
              icon="print"
            >
              Cetak Label
            </AdminButtonLink>
          </>
        }
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}
      {galat ? <AdminBanner tone="error">{GALAT[galat] ?? "Aksi gagal — coba lagi."}</AdminBanner> : null}

      <AdminCard>
        <OrderStepper status={status} />
      </AdminCard>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        {/* ── Kolom kiri ── */}
        <div className="space-y-4">
          <AdminCard>
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Item Pesanan</h2>
            <ul className="divide-y divide-neutral-100 text-sm">
              {order.items.map((it) => (
                <li key={it.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium text-neutral-800">{it.productName}</p>
                    <p className="text-[11px] text-neutral-400">
                      {it.sku}
                      {it.variantName ? ` · ${it.variantName}` : ""} · {it.qty} ×{" "}
                      {formatIDR(String(it.unitPrice))}
                      {it.tierMinQty ? ` (tier min. ${it.tierMinQty})` : ""}
                    </p>
                    {it.isPreOrder ? (
                      <span className="mt-1 inline-block rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                        Pre-order{it.leadTimeDays ? ` · lead time ${it.leadTimeDays} hari` : ""}
                      </span>
                    ) : null}
                  </div>
                  <span className="font-semibold text-neutral-900">
                    {formatIDR(String(it.lineTotal))}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 space-y-1 border-t border-neutral-100 pt-3 text-sm">
              <p className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>{formatIDR(String(order.subtotal))}</span>
              </p>
              {Number(order.discountTotal) > 0 ? (
                <p className="flex justify-between text-neutral-600">
                  <span>Diskon{order.voucher ? ` (${order.voucher.code})` : ""}</span>
                  <span>-{formatIDR(String(order.discountTotal))}</span>
                </p>
              ) : null}
              <p className="flex justify-between text-neutral-600">
                <span>
                  Ongkir{order.shippingMethod ? ` (${order.shippingMethod.name})` : ""}
                </span>
                <span>{formatIDR(String(order.shippingCost))}</span>
              </p>
              <p className="flex justify-between text-neutral-600">
                <span>Biaya penanganan</span>
                <span>{formatIDR(String(order.handlingFee))}</span>
              </p>
              <p className="flex justify-between border-t border-neutral-100 pt-2 text-base font-bold text-neutral-900">
                <span>Total</span>
                <span>{formatIDR(String(order.grandTotal))}</span>
              </p>
            </div>
          </AdminCard>

          {order.payments.length > 0 ? (
            <AdminCard>
              <h2 className="mb-3 text-sm font-semibold text-neutral-900">Pembayaran</h2>
              {order.payments.some((p) => p.method === "transfer_manual" && p.status === "PENDING") ? (
                <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                  Pelanggan menyatakan sudah transfer — cek mutasi rekening, lalu klik “Tandai Lunas” di
                  kolom Aksi.
                </p>
              ) : null}
              <ul className="space-y-2 text-sm">
                {order.payments.map((pay) => (
                  <li
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2"
                  >
                    <span className="text-xs text-neutral-500">
                      {fmt(pay.createdAt)} · {paymentMethodLabel(pay.method)} · {pay.gateway}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-neutral-800">
                        {formatIDR(String(pay.amount))}
                      </span>
                      <Badge
                        variant={
                          pay.status === "PAID"
                            ? "success"
                            : pay.status === "PENDING"
                              ? "warning"
                              : pay.status === "REFUNDED" || pay.status === "EXPIRED"
                                ? "danger"
                                : "muted"
                        }
                      >
                        {pay.status}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </AdminCard>
          ) : null}

          {order.complaints.length > 0 ? (
            <AdminCard>
              <h2 className="mb-3 text-sm font-semibold text-neutral-900">Klaim / Komplain</h2>
              <ul className="space-y-3">
                {order.complaints.map((c) => (
                  <li key={c.id} className="rounded-lg border border-neutral-200/80 p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-neutral-800">
                        {COMPLAINT_TYPE_LABEL[c.type] ?? c.type}
                      </p>
                      <Badge
                        variant={
                          c.status === "OPEN" || c.status === "INFO_REQUESTED"
                            ? "warning"
                            : c.status === "RESOLVED" || c.status === "APPROVED"
                              ? "success"
                              : "muted"
                        }
                      >
                        {c.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">{c.reason}</p>
                    {c.resolutionNote ? (
                      <p className="mt-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[12px] text-emerald-800">
                        Penyelesaian: {c.resolutionNote}
                      </p>
                    ) : (
                      <form
                        action={resolveComplaintAction}
                        className="mt-2.5 flex flex-wrap items-center gap-1.5"
                      >
                        <input type="hidden" name="complaintId" value={c.id} />
                        <input
                          name="resolutionNote"
                          placeholder="Catatan penyelesaian…"
                          className={cn(fieldInputCls, "h-8 min-w-40 flex-1 px-2 text-xs")}
                        />
                        <select
                          name="status"
                          defaultValue="RESOLVED"
                          aria-label="Status klaim"
                          className={cn(fieldSelectCls, "h-8 px-2 text-xs")}
                        >
                          <option value="RESOLVED">Selesai</option>
                          <option value="APPROVED">Disetujui</option>
                          <option value="INFO_REQUESTED">Minta info</option>
                          <option value="REJECTED">Ditolak</option>
                        </select>
                        <SubmitButton size="sm" variant="outline" pendingText="…">
                          Simpan
                        </SubmitButton>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </AdminCard>
          ) : null}

          {order.events.length > 0 ? (
            <AdminCard>
              <h2 className="mb-3 text-sm font-semibold text-neutral-900">Riwayat Pengiriman</h2>
              <ul className="space-y-2.5">
                {order.events.map((e) => (
                  <li key={e.id} className="flex gap-2.5 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-shopee" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-neutral-800">{e.status}</p>
                      <p className="text-[11px] text-neutral-400">
                        {e.occurredAt ? fmt(e.occurredAt) : "—"}
                        {e.description ? ` · ${e.description}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </AdminCard>
          ) : null}

          <AdminCard
            header={{
              title: "Ulasan Pembeli",
              description: "Satu ulasan per pesanan — tampil di halaman produk & kartu beranda.",
            }}
          >
            {order.reviews.map((r) => (
              <div key={r.id} className="mb-3 rounded-lg border border-neutral-200 bg-neutral-50/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-neutral-800">
                    {r.product?.name ?? "Produk"} · ★ {r.rating}
                  </span>
                  <form action={deleteReviewAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="orderId" value={order.id} />
                    <SubmitButton size="sm" variant="danger" confirm="Hapus ulasan ini?">
                      Hapus
                    </SubmitButton>
                  </form>
                </div>
                {r.body ? (
                  <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">{r.body}</p>
                ) : null}
                <p className="mt-1 text-[11px] text-neutral-400">{fmt(r.createdAt)}</p>
              </div>
            ))}
            <form action={saveReviewAction} className="space-y-2.5 border-t border-neutral-100 pt-3">
              <input type="hidden" name="orderId" value={order.id} />
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className={fieldLabelCls} htmlFor="reviewRating">
                    Rating
                  </label>
                  <select
                    id="reviewRating"
                    name="rating"
                    defaultValue={order.reviews[0]?.rating ?? 5}
                    className={fieldInputCls}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} ★
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={fieldLabelCls} htmlFor="reviewProduct">
                    Produk yang diulas
                  </label>
                  <select
                    id="reviewProduct"
                    name="productId"
                    defaultValue={order.reviews[0]?.productId ?? order.items[0]?.productId ?? ""}
                    className={fieldInputCls}
                  >
                    {productOptions.map(([pid, pname]) => (
                      <option key={pid} value={pid}>
                        {pname}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className={fieldLabelCls} htmlFor="reviewBody">
                  Isi ulasan (opsional)
                </label>
                <textarea
                  id="reviewBody"
                  name="body"
                  rows={2}
                  defaultValue={order.reviews[0]?.body ?? ""}
                  placeholder="Kualitas cetak, ketepatan waktu, pelayanan…"
                  className={fieldTextareaCls}
                />
              </div>
              <SubmitButton size="sm" pendingText="Menyimpan…">
                {order.reviews.length > 0 ? "Perbarui Ulasan" : "Catat Ulasan"}
              </SubmitButton>
            </form>
          </AdminCard>
        </div>

        {/* ── Kolom kanan ── */}
        <div className="space-y-4">
          <AdminCard>
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Pelanggan & Alamat</h2>
            <p className="text-sm font-medium text-neutral-800">{order.customer.name}</p>
            <p className="text-xs text-neutral-500">
              WA: +{order.customer.phone} ·{" "}
              <a href={waLink(order.customer.phone, "Halo")} className="text-shopee hover:underline">
                buka WhatsApp
              </a>
            </p>
            <div className="mt-3 border-t border-neutral-100 pt-3 text-xs leading-relaxed text-neutral-600">
              <p className="font-medium text-neutral-800">{order.recipientName}</p>
              <p>{order.addressLine}</p>
              <p>
                {[order.district, order.city, order.province, order.postalCode]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <p>Telp: {order.recipientPhone}</p>
              {order.courierCode || order.courierService || order.trackingNumber ? (
                <p className="mt-1.5">
                  Kirim:{" "}
                  <span className="font-medium text-neutral-800">
                    {[order.courierCode?.toUpperCase(), order.courierService]
                      .filter(Boolean)
                      .join(" — ")}
                  </span>
                  {order.trackingNumber ? (
                    <span className="block font-mono">Resi: {order.trackingNumber}</span>
                  ) : null}
                </p>
              ) : null}
            </div>
            {order.buyerNote ? (
              <p className="mt-3 rounded-lg bg-shopee-light px-2.5 py-2 text-xs text-neutral-600">
                Catatan pembeli: {order.buyerNote}
              </p>
            ) : null}
            {order.paymentExpiredAt ? (
              <p className="mt-2 text-[11px] text-neutral-400">
                Batas bayar: {fmt(order.paymentExpiredAt)}
              </p>
            ) : null}
            {claimOpen ? (
              <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800">
                Masa klaim sampai {fmt(order.claimDeadlineAt)}.
              </p>
            ) : null}
          </AdminCard>

          {/* Aksi kontekstual */}
          <AdminCard>
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Aksi</h2>

            <div className="space-y-2.5">
              {status === "PENDING_PAYMENT" ? (
                <form action={markPaidAction}>
                  <input type="hidden" name="id" value={order.id} />
                  <SubmitButton
                    className="w-full"
                    confirm="Tandai pembayaran diterima (QRIS/VA/transfer) & proses pesanan?"
                    pendingText="Memproses…"
                  >
                    Tandai Lunas → Proses Pesanan
                  </SubmitButton>
                </form>
              ) : null}

              {status === "AWAITING_DESIGN" ? (
                <form action={saveOrderAction}>
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value="IN_PRODUCTION" />
                  <SubmitButton
                    className="w-full"
                    confirm="Konfirmasi desain/logo disepakati? Pesanan masuk antrian produksi."
                    pendingText="Memproses…"
                  >
                    Konfirmasi Desain → Produksi
                  </SubmitButton>
                </form>
              ) : null}

              {status === "IN_PRODUCTION" ? (
                <form action={saveOrderAction} className="space-y-2.5">
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value="SHIPPED" />
                  <div>
                    <label className={fieldLabelCls} htmlFor="courierCode">
                      Kurir
                    </label>
                    <input
                      id="courierCode"
                      name="courierCode"
                      defaultValue={order.courierCode ?? ""}
                      placeholder="mis. jne-reg / go-send"
                      className={fieldInputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls} htmlFor="courierService">
                      Layanan (opsional)
                    </label>
                    <input
                      id="courierService"
                      name="courierService"
                      defaultValue={order.courierService ?? ""}
                      placeholder="REG / YES / EZ…"
                      className={fieldInputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls} htmlFor="trackingNumber">
                      Nomor resi
                    </label>
                    <input
                      id="trackingNumber"
                      name="trackingNumber"
                      defaultValue={order.trackingNumber ?? ""}
                      placeholder="Resi kurir"
                      className={cn(fieldInputCls, "font-mono")}
                    />
                  </div>
                  <SubmitButton className="w-full" pendingText="Memproses…">
                    Tandai Dikirim
                  </SubmitButton>
                </form>
              ) : null}

              {status === "SHIPPED" ? (
                <form action={saveOrderAction}>
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value="DELIVERED" />
                  <SubmitButton
                    className="w-full"
                    confirm="Tandai paket diterima pembeli? Masa klaim 3×24 jam mulai berjalan."
                    pendingText="Memproses…"
                  >
                    Tandai Diterima (mulai klaim 3×24 jam)
                  </SubmitButton>
                </form>
              ) : null}

              {status === "DELIVERED" ? (
                <form action={saveOrderAction}>
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value="COMPLETED" />
                  <SubmitButton className="w-full" confirm="Tandai pesanan selesai?" pendingText="Memproses…">
                    Tandai Selesai
                  </SubmitButton>
                </form>
              ) : null}

              {status !== "CANCELLED" && status !== "REFUNDED" ? (
                <form action={saveOrderAction}>
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value={status === "PENDING_PAYMENT" ? "CANCELLED" : "REFUNDED"} />
                  <SubmitButton
                    variant="danger"
                    className="w-full"
                    confirm={
                      status === "PENDING_PAYMENT"
                        ? "Batalkan pesanan ini?"
                        : "Tandai dana kembali (refund) untuk pesanan ini?"
                    }
                    pendingText="Memproses…"
                  >
                    {status === "PENDING_PAYMENT" ? "Batalkan Pesanan" : "Refund / Dana Kembali"}
                  </SubmitButton>
                </form>
              ) : null}
            </div>

            <details className="mt-4 border-t border-neutral-100 pt-3">
              <summary className="cursor-pointer text-xs font-medium text-neutral-500 hover:text-neutral-800">
                Ubah manual (status / kurir / resi)
              </summary>
              <form action={saveOrderAction} className="mt-3 space-y-2.5">
                <input type="hidden" name="id" value={order.id} />
                <select
                  name="status"
                  defaultValue={order.status}
                  aria-label="Status pesanan"
                  className={fieldInputCls}
                >
                  {Object.entries(ORDER_STATUS_LABEL).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  name="courierCode"
                  defaultValue={order.courierCode ?? ""}
                  placeholder="Kode kurir"
                  aria-label="Kode kurir"
                  className={fieldInputCls}
                />
                <input
                  name="courierService"
                  defaultValue={order.courierService ?? ""}
                  placeholder="Layanan"
                  aria-label="Layanan kurir"
                  className={fieldInputCls}
                />
                <input
                  name="trackingNumber"
                  defaultValue={order.trackingNumber ?? ""}
                  placeholder="Nomor resi"
                  aria-label="Nomor resi"
                  className={cn(fieldInputCls, "font-mono")}
                />
                <AdminActionBar className="mx-0 lg:mx-0 sm:px-5 lg:px-5">
                  <SubmitButton variant="outline" className="w-full" pendingText="Menyimpan…">
                    Simpan Perubahan
                  </SubmitButton>
                </AdminActionBar>
              </form>
            </details>
          </AdminCard>

          {/* Template WhatsApp */}
          <AdminCard
            header={{
              title: "Template WhatsApp",
              description: "Pilih pesan yang sesuai, salin atau langsung buka WhatsApp.",
            }}
          >
            <WaTemplates phone={order.customer.phone} templates={waMessages} />
          </AdminCard>

          {/* Catatan internal */}
          <AdminCard
            header={{
              title: "Catatan Internal",
              description: "Hanya terlihat di panel admin — mis. hasil nego desain, catatan produksi.",
            }}
          >
            {order.notes.length === 0 ? (
              <p className="mb-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-400">
                Belum ada catatan.
              </p>
            ) : (
              <ul className="mb-3 space-y-2">
                {order.notes.map((n) => (
                  <li key={n.id} className="rounded-lg bg-neutral-50 px-3 py-2 text-xs">
                    <p className="leading-relaxed text-neutral-700">{n.body}</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-neutral-400">{fmt(n.createdAt)}</span>
                      <form action={deleteOrderNoteAction}>
                        <input type="hidden" name="id" value={order.id} />
                        <input type="hidden" name="noteId" value={n.id} />
                        <SubmitButton variant="ghost" size="sm" className="h-6 px-1.5 text-[10px]" pendingText="…">
                          Hapus
                        </SubmitButton>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <form action={addOrderNoteAction} className="space-y-2">
              <input type="hidden" name="id" value={order.id} />
              <textarea
                name="body"
                rows={2}
                required
                placeholder="Tulis catatan…"
                aria-label="Isi catatan internal"
                className={fieldTextareaCls}
              />
              <SubmitButton size="sm" className="w-full" pendingText="Menyimpan…">
                Tambah Catatan
              </SubmitButton>
            </form>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
