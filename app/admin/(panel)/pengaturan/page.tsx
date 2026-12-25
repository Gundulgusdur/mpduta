import { prisma } from "@/lib/prisma";
import { saveSettingsAction } from "@/lib/admin/actions";
import { DEFAULT_SETTINGS, parseStoreSettings } from "@/lib/admin/settings";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { Badge } from "@/components/ui/badge";

// Pengaturan membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ tersimpan?: string }>;
}

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

const section = "rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5";

export default async function AdminPengaturanPage({ searchParams }: Props) {
  const { tersimpan } = await searchParams;

  let settings = DEFAULT_SETTINGS;
  let savedAt: Date | null = null;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "toko" } });
    if (row) {
      settings = parseStoreSettings(row.value);
      savedAt = row.updatedAt;
    }
  } catch {
    // DB belum siap — pakai default
  }

  const midtransKey = process.env.MIDTRANS_SERVER_KEY ?? "";
  const midtransProd = !midtransKey.toUpperCase().includes("FAKE") && midtransKey.length > 10;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "";
  const baseUrlOk = baseUrl.startsWith("https://");

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pengaturan"
        description="Biaya penanganan, batas bayar, voucher loyalitas, dan status integrasi."
      />

      {tersimpan === "1" ? (
        <AdminBanner tone="success">Pengaturan tersimpan.</AdminBanner>
      ) : null}
      {savedAt ? (
        <p className="text-[11px] text-neutral-400">
          Terakhir disimpan {savedAt.toLocaleString("id-ID")}.
        </p>
      ) : null}

      <form action={saveSettingsAction} className="space-y-4">
        {/* Biaya & batas bayar */}
        <section className={section}>
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Biaya & Batas Pembayaran</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={labelCls} htmlFor="handlingFee">Biaya penanganan (Rp)</label>
              <input
                id="handlingFee"
                name="handlingFee"
                type="number"
                min={0}
                step={1}
                defaultValue={settings.handlingFee}
                className={inputCls}
              />
              <p className="mt-1 text-[11px] text-neutral-400">
                Ditambahkan ke total checkout (biaya gateway & pengemasan).
              </p>
            </div>
            <div>
              <label className={labelCls} htmlFor="expiryHours">Batas bayar (jam)</label>
              <input
                id="expiryHours"
                name="expiryHours"
                type="number"
                min={1}
                defaultValue={settings.payment.expiryHours}
                className={inputCls}
              />
              <p className="mt-1 text-[11px] text-neutral-400">
                Pesanan belum bayar kedaluwarsa setelah batas ini.
              </p>
            </div>
            <div>
              <label className={labelCls} htmlFor="shippingNote">Catatan pengiriman</label>
              <input
                id="shippingNote"
                name="shippingNote"
                defaultValue={settings.shipping.note}
                placeholder="Tampil di checkout"
                className={inputCls}
              />
              <p className="mt-1 text-[11px] text-neutral-400">
                Gratis ongkir & tarif kurir diatur di menu Pengiriman.
              </p>
            </div>
          </div>
        </section>

        {/* Voucher loyalitas */}
        <section className={section}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Voucher Pelanggan Loyal</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Voucher otomatis untuk repeat order (terikat nomor WhatsApp).
          </p>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              name="loyaltyEnabled"
              defaultChecked={settings.loyalty.enabled}
              className="h-4 w-4 accent-[#d9480f]"
            />
            Aktifkan — beri voucher setiap order ke-N yang <em>Selesai</em>
          </label>

          <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label className={labelCls} htmlFor="everyNthOrder">Setiap order ke-</label>
              <input
                id="everyNthOrder"
                name="everyNthOrder"
                type="number"
                min={2}
                defaultValue={settings.loyalty.everyNthOrder}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="loyaltyType">Jenis</label>
              <select
                id="loyaltyType"
                name="loyaltyType"
                defaultValue={settings.loyalty.discountType}
                className={inputCls}
              >
                <option value="PERCENT">Diskon %</option>
                <option value="FIXED">Potongan Rp</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="loyaltyValue">Nilai</label>
              <input
                id="loyaltyValue"
                name="loyaltyValue"
                type="number"
                min={1}
                defaultValue={settings.loyalty.discountValue}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="loyaltyMaxDiscount">Maks. diskon</label>
              <input
                id="loyaltyMaxDiscount"
                name="loyaltyMaxDiscount"
                type="number"
                min={0}
                defaultValue={settings.loyalty.maxDiscount ?? ""}
                placeholder="—"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="loyaltyMinPurchase">Min. belanja</label>
              <input
                id="loyaltyMinPurchase"
                name="loyaltyMinPurchase"
                type="number"
                min={0}
                defaultValue={settings.loyalty.minPurchase ?? ""}
                placeholder="—"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="loyaltyValidDays">Berlaku (hari)</label>
              <input
                id="loyaltyValidDays"
                name="loyaltyValidDays"
                type="number"
                min={1}
                defaultValue={settings.loyalty.validDays}
                className={inputCls}
              />
            </div>
          </div>

          <p className="mt-3 rounded-lg bg-shopee-light px-3 py-2 text-[11px] leading-relaxed text-neutral-600">
            Voucher personal terikat nomor WA (kolom <code>boundPhone</code>) dan tampil di halaman
            Lacak Pesanan begitu syarat tercapai. Checkout memvalidasi kecocokan nomor — kode tidak
            bisa dipakai orang lain.
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton pendingText="Menyimpan…">Simpan Pengaturan</SubmitButton>
        </div>
      </form>

      {/* Status konfigurasi (read-only, dari env) */}
      <section className={section}>
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Status Integrasi</h2>
        <ul className="divide-y divide-neutral-100 text-[13px]">
          <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex items-center gap-2 text-neutral-700">
              <AdminIcon name="wallet" className="h-4 w-4 text-neutral-400" />
              Midtrans (pembayaran online)
            </span>
            <span className="flex items-center gap-2">
              {midtransProd ? (
                <Badge variant="success">Server key aktif</Badge>
              ) : (
                <Badge variant="warning">Sandbox / belum diisi</Badge>
              )}
              <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] text-neutral-500">
                MIDTRANS_SERVER_KEY
              </code>
            </span>
          </li>
          <li className="flex flex-wrap items-start justify-between gap-2 py-2.5">
            <span className="flex items-center gap-2 text-neutral-700">
              <AdminIcon name="alert" className="h-4 w-4 text-neutral-400" />
              Kanal fee terendah
            </span>
            <span className="max-w-72 text-right text-[11px] leading-relaxed text-neutral-500">
              Set default <strong>QRIS &amp; Virtual Account</strong> di dashboard Midtrans; e-wallet/kartu
              berfee persentase. Transfer bank manual 0% tersedia di halaman sukses.
            </span>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex items-center gap-2 text-neutral-700">
              <AdminIcon name="external" className="h-4 w-4 text-neutral-400" />
              URL webhook Midtrans
            </span>
            <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] text-neutral-500">
              {baseUrlOk ? `${baseUrl}/api/webhooks/midtrans` : "NEXT_PUBLIC_BASE_URL belum https"}
            </code>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex items-center gap-2 text-neutral-700">
              <AdminIcon name="image" className="h-4 w-4 text-neutral-400" />
              Upload foto produk (Vercel Blob)
            </span>
            {process.env.BLOB_READ_WRITE_TOKEN ? (
              <Badge variant="success">Aktif</Badge>
            ) : (
              <Badge variant="warning">Fallback URL</Badge>
            )}
          </li>
          <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex items-center gap-2 text-neutral-700">
              <AdminIcon name="clock" className="h-4 w-4 text-neutral-400" />
              Cron harian (stok & pengingat)
            </span>
            <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] text-neutral-500">
              0 18 * * * → /api/cron
            </code>
          </li>
        </ul>
        <p className="mt-3 text-[11px] leading-relaxed text-neutral-400">
          Nilai di atas dibaca dari environment server (Vercel → Settings → Environment Variables) —
          ubah di sana lalu redeploy.
        </p>
      </section>
    </div>
  );
}
