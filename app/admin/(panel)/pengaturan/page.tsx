import { prisma } from "@/lib/prisma";
import { saveSettingsAction } from "@/lib/admin/actions";
import { DEFAULT_SETTINGS, parseStoreSettings } from "@/lib/admin/settings";
import { midtransMode } from "@/lib/midtrans";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { AdminCard } from "@/components/admin/card";
import { AdminActionBar } from "@/components/admin/action-bar";
import {
  fieldInputCls as inputCls,
  fieldLabelCls as labelCls,
} from "@/components/admin/form-fields";
import { Badge } from "@/components/ui/badge";

// Pengaturan membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ tersimpan?: string }>;
}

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

  const gatewayMode = midtransMode();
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
        <AdminCard header={{ title: "Biaya & Batas Pembayaran" }}>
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
                Ditambahkan ke total checkout (biaya gateway & pengemasan) — otomatis Rp0 selama
                gateway belum production (transfer 0% jadi jalur utama).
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
        </AdminCard>

        {/* Voucher loyalitas */}
        <AdminCard
          header={{
            title: "Voucher Pelanggan Loyal",
            description: "Voucher otomatis untuk repeat order (terikat nomor WhatsApp).",
          }}
        >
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
        </AdminCard>

        <AdminActionBar>
          <SubmitButton pendingText="Menyimpan…">Simpan Pengaturan</SubmitButton>
        </AdminActionBar>
      </form>

      {/* Status konfigurasi (read-only, dari env) */}
      <AdminCard header={{ title: "Status Integrasi" }}>
        <ul className="divide-y divide-neutral-100 text-[13px]">
          <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex items-center gap-2 text-neutral-700">
              <AdminIcon name="wallet" className="h-4 w-4 text-neutral-400" />
              Midtrans (pembayaran online)
            </span>
            <span className="flex items-center gap-2">
              {gatewayMode === "live" ? (
                <Badge variant="success">Production aktif</Badge>
              ) : gatewayMode === "sandbox" ? (
                <Badge variant="info">Sandbox — mode uji</Badge>
              ) : (
                <Badge variant="warning">Belum diisi</Badge>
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
      </AdminCard>

      {/* Checklist aktivasi Midtrans */}
      <AdminCard
        header={{
          title: "Checklist Aktivasi Midtrans",
          description: (
            <>
              Dilakukan setelah pendaftaran Midtrans disetujui — tanpa perubahan kode.
              {gatewayMode === "live"
                ? " Status: sudah aktif (production)."
                : gatewayMode === "sandbox"
                  ? " Status: mode uji sandbox — selesaikan langkah di bawah untuk produksi."
                  : " Status: belum ada server key."}
            </>
          ),
        }}
      >
        <ol className="list-inside list-decimal space-y-1.5 text-[13px] leading-relaxed text-neutral-600">
          <li>
            Salin <strong>Production Server Key</strong> dari dashboard Midtrans
            (Settings → Access Keys).
          </li>
          <li>
            Vercel → Settings → Environment Variables: isi{" "}
            <code className="rounded bg-neutral-100 px-1 font-mono text-[11px]">MIDTRANS_SERVER_KEY</code>{" "}
            dengan production key dan set{" "}
            <code className="rounded bg-neutral-100 px-1 font-mono text-[11px]">MIDTRANS_IS_PRODUCTION=true</code>.
          </li>
          <li>
            Daftarkan webhook{" "}
            <code className="rounded bg-neutral-100 px-1 font-mono text-[11px]">
              {baseUrlOk ? `${baseUrl}/api/webhooks/midtrans` : "/api/webhooks/midtrans"}
            </code>{" "}
            di dashboard Midtrans (mode <strong>Production</strong>).
          </li>
          <li>
            Set default <strong>QRIS &amp; Virtual Account</strong> di dashboard Midtrans — kanal
            fee terendah.
          </li>
          <li>
            Redeploy — toko otomatis kembali ke <em>pembayaran online-first</em> dan Biaya
            Penanganan dari pengaturan berlaku lagi.
          </li>
        </ol>
        <p className="mt-3 rounded-lg bg-shopee-light px-3 py-2 text-[11px] leading-relaxed text-neutral-600">
          Selama checklist ini belum selesai: pelanggan membayar via{" "}
          <strong>transfer bank 0%</strong> (admin mengonfirmasi mutasi maks. 1×24 jam) dan{" "}
          <strong>Biaya Penanganan Rp0</strong> otomatis.
        </p>
      </AdminCard>
    </div>
  );
}
