import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatIDR, ORDER_STATUS_LABEL } from "@/lib/format";
import { getStoreProfile } from "@/lib/admin/settings";
import { getCustomerSession } from "@/lib/customer-session";
import { customerLoginAction } from "@/lib/customer/actions";
import { midtransMode } from "@/lib/midtrans";
import { PayButton } from "@/components/shop/pay-button";
import { TransferButton } from "@/components/shop/transfer-button";

// Halaman sukses membaca pesanan — blocking render.
export const instant = false;

export const metadata: Metadata = {
  title: "Pesanan Berhasil Dibuat",
  robots: { index: false, follow: false },
};

interface Props {
  searchParams: Promise<{ no?: string }>;
}

export default async function PesananSuksesPage({ searchParams }: Props) {
  const { no } = await searchParams;
  if (!no) notFound();

  const session = await getCustomerSession();

  let order: Awaited<ReturnType<typeof loadOrder>> | null = null;
  const profile = await getStoreProfile();
  async function loadOrder() {
    return prisma.order.findUnique({
      where: { number: no },
      include: {
        items: true,
        payments: true,
        customer: { select: { id: true, name: true, phone: true } },
      },
    });
  }
  try {
    order = await loadOrder();
  } catch {
    order = null;
  }
  if (!order) notFound();

  // Sesi ada tetapi nomor bukan milik sesi → kunci rincian (lacak via nomor WA).
  const isOwn = session === null || session.id === order.customer.id;
  if (!isOwn) {
    return (
      <main className="mx-auto max-w-3xl px-3 py-6 sm:px-4 sm:py-10">
        <div className="rounded-xl border border-neutral-200/60 bg-white p-6 text-center sm:p-8">
          <p className="text-3xl">🔒</p>
          <h1 className="mt-2 text-base font-bold text-neutral-900">
            Pesanan ini bukan milik nomor di perangkat ini
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Masuk dengan nomor WhatsApp yang dipakai saat checkout untuk melihat rincian{" "}
            <strong className="font-mono">{order.number}</strong>.
          </p>
          <form action={customerLoginAction} className="mx-auto mt-4 flex max-w-sm gap-2">
            <input
              name="phone"
              inputMode="tel"
              placeholder="08xxxxxxxxxx"
              aria-label="Nomor WhatsApp"
              className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
            />
            <input type="hidden" name="next" value={`/pesanan/sukses?no=${encodeURIComponent(order.number)}`} />
            <button
              type="submit"
              className="h-9 shrink-0 rounded-lg bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              Masuk
            </button>
          </form>
          <div className="mt-4 flex justify-center gap-2">
            <Link
              href="/pesanan"
              className="inline-flex h-10 items-center rounded-xl border border-neutral-200 px-5 text-sm font-semibold text-neutral-600 transition-colors hover:border-shopee hover:text-shopee"
            >
              Ke Pesanan Saya
            </Link>
            <Link
              href="/#produk"
              className="inline-flex h-10 items-center rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-500 hover:text-shopee"
            >
              Lanjut belanja
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const manualPayment = order.payments.find((p) => p.method === "transfer_manual");

  // Gateway belum production (belum approve / sandbox) → transfer bank 0% jadi jalur utama.
  const gatewayMode = midtransMode();
  const gatewayLive = gatewayMode === "live";

  const waText = encodeURIComponent(
    `Halo, saya baru membuat pesanan *${order.number}* di Duta Sablon Cup. Mohon konfirmasi desain & pembayaran. Terima kasih!`,
  );

  return (
    <main className="mx-auto max-w-3xl px-3 py-4 sm:px-4 sm:py-6">
      {/* Header sukses */}
      <div className="rounded-xl border border-neutral-200/60 bg-white p-6 text-center sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f7f5] text-3xl text-success">
          ✓
        </div>
        <h1 className="mt-3 text-lg font-bold text-neutral-900">Pesanan Berhasil Dibuat!</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Simpan nomor pesanan ini untuk melacak & konfirmasi desain.
        </p>
        <p className="mt-4 inline-block rounded-xl bg-shopee-soft px-5 py-2.5 font-mono text-xl font-bold tracking-wide text-shopee">
          {order.number}
        </p>

        <div className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
            <p className="text-[11px] uppercase tracking-wide text-neutral-400">Status</p>
            <p className="mt-0.5 font-semibold text-shopee">
              {ORDER_STATUS_LABEL[order.status] ?? order.status}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
            <p className="text-[11px] uppercase tracking-wide text-neutral-400">Total</p>
            <p className="mt-0.5 font-semibold text-neutral-900">{formatIDR(String(order.grandTotal))}</p>
          </div>
          <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
            <p className="text-[11px] uppercase tracking-wide text-neutral-400">Bayar sebelum</p>
            <p className="mt-0.5 font-semibold text-neutral-900">
              {order.paymentExpiredAt?.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }) ?? "24 jam"}
            </p>
          </div>
        </div>
      </div>

      {/* Rincian */}
      <div className="mt-3 rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-neutral-900">Rincian Pesanan</h2>
        <ul className="mt-2 divide-y divide-neutral-100 border-t border-neutral-100 text-sm">
          {order.items.map((it) => (
            <li key={it.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="font-medium text-neutral-800">{it.productName}</p>
                <p className="text-xs text-neutral-500">
                  {it.sku}
                  {it.variantName ? ` · ${it.variantName}` : ""} · {it.qty} ×{" "}
                  {formatIDR(String(it.unitPrice))}
                  {it.isPreOrder && it.leadTimeDays ? ` · Pre-Order ±${it.leadTimeDays} hari` : ""}
                </p>
              </div>
              <span className="shrink-0 font-semibold text-shopee">{formatIDR(String(it.lineTotal))}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 space-y-1 border-t border-neutral-100 pt-2 text-sm">
          <p className="flex justify-between text-neutral-600">
            <span>Subtotal</span>
            <span>{formatIDR(String(order.subtotal))}</span>
          </p>
          <p className="flex justify-between text-neutral-600">
            <span>Biaya Penanganan</span>
            <span>{formatIDR(String(order.handlingFee))}</span>
          </p>
          <p className="flex justify-between border-t border-neutral-100 pt-2 text-base font-bold text-shopee">
            <span className="text-neutral-900">Total</span>
            <span>{formatIDR(String(order.grandTotal))}</span>
          </p>
        </div>
        <div className="mt-3 border-t border-neutral-100 pt-3 text-xs leading-relaxed text-neutral-500">
          <p className="font-medium text-neutral-700">Kirim ke:</p>
          <p>{order.recipientName} · {order.recipientPhone}</p>
          <p>{order.addressLine}, {[order.district, order.city, order.province, order.postalCode].filter(Boolean).join(", ")}</p>
          {order.buyerNote ? <p className="mt-1 italic">Catatan: {order.buyerNote}</p> : null}
        </div>
      </div>

      {/* Pembayaran */}
      <div className="mt-3 rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-neutral-900">Pembayaran</h2>
        {order.status !== "PENDING_PAYMENT" ? (
          <p className="mt-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
            ✓ Pembayaran diterima — pesanan lanjut diproses. Terima kasih!
          </p>
        ) : (
          <>
            {manualPayment?.status === "PENDING" ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                Transfer tercatat — admin mengonfirmasi mutasi rekening (maks. 1×24 jam).
              </p>
            ) : null}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {gatewayLive ? (
                <>
                  <div className="rounded-xl border border-neutral-200 p-3.5">
                    <p className="text-xs font-semibold text-neutral-800">QRIS / Virtual Account / e-wallet</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
                      Bayar online lewat Midtrans — status pesanan otomatis diperbarui. Batas 24 jam.
                    </p>
                    <div className="mt-3">
                      <PayButton orderNumber={order.number} label="Bayar Online" className="w-full" />
                    </div>
                  </div>
                  <div className="rounded-xl border border-neutral-200 p-3.5">
                    <p className="text-xs font-semibold text-neutral-800">Transfer Bank — 0% biaya</p>
                    <div className="mt-2">
                      <TransferButton
                        orderNumber={order.number}
                        showInstructions
                        bankName={profile.bankName}
                        bankAccount={profile.bankAccount}
                        amount={formatIDR(String(order.grandTotal))}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Transfer bank = jalur utama selama gateway belum aktif */}
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50/40 p-3.5">
                    <p className="text-xs font-semibold text-neutral-800">
                      🏦 Transfer Bank — 0% biaya <span className="text-neutral-400">(utama)</span>
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
                      Pembayaran online QRIS/VA/e-wallet{" "}
                      {gatewayMode === "sandbox"
                        ? "dalam mode uji (sandbox) — aktif penuh setelah gateway disetujui."
                        : "segera aktif setelah gateway Midtrans disetujui."}{" "}
                      Batas 24 jam.
                    </p>
                    <div className="mt-2">
                      <TransferButton
                        orderNumber={order.number}
                        showInstructions
                        bankName={profile.bankName}
                        bankAccount={profile.bankAccount}
                        amount={formatIDR(String(order.grandTotal))}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl border border-neutral-200 p-3.5">
                    <p className="text-xs font-semibold text-neutral-800">QRIS / Virtual Account / e-wallet</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
                      {gatewayMode === "sandbox"
                        ? "Mode uji (sandbox) — untuk pengujian sebelum gateway aktif. Batas 24 jam."
                        : "Segera aktif — pembayaran online menyusul saat gateway disetujui."}
                    </p>
                    <div className="mt-3">
                      <PayButton orderNumber={order.number} label="Bayar Online" className="w-full" />
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Langkah selanjutnya */}
      <div className="mt-3 rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-neutral-900">Langkah Selanjutnya</h2>
        <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm text-neutral-600">
          <li>Simpan nomor pesanan <strong>{order.number}</strong> untuk lacak pesanan.</li>
          <li>
            Desain/logo disepakati via WhatsApp — kirim file logo ke admin, produksi mulai
            setelah desain disepakati.
          </li>
          <li>
            {gatewayLive ? (
              <>
                Bayar lewat <strong>QRIS/VA/e-wallet</strong> atau <strong>transfer bank 0%</strong> — batas 24 jam.
              </>
            ) : (
              <>
                Bayar lewat <strong>transfer bank 0%</strong> — batas 24 jam. Pembayaran online
                (QRIS/VA/e-wallet) segera aktif.
              </>
            )}
          </li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={`https://wa.me/62${(order.customer.phone || "").replace(/\D/g, "").replace(/^62/, "")}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center rounded-xl border border-shopee px-5 text-sm font-semibold text-shopee transition-colors hover:bg-shopee-light"
          >
            💬 Konfirmasi via WhatsApp
          </a>
          <Link
            href="/pesanan"
            className="inline-flex h-10 items-center rounded-xl border border-neutral-200 px-5 text-sm font-semibold text-neutral-600 transition-colors hover:border-shopee hover:text-shopee"
          >
            Lacak Pesanan
          </Link>
          <Link
            href="/#produk"
            className="inline-flex h-10 items-center rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-500 hover:text-shopee"
          >
            Lanjut belanja
          </Link>
        </div>
      </div>
    </main>
  );
}
