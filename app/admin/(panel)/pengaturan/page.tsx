import { prisma } from "@/lib/prisma";
import { saveSettingsAction } from "@/lib/admin/actions";
import { DEFAULT_SETTINGS, type StoreSettings } from "@/lib/admin/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Pengaturan membaca DB — blocking render.
export const instant = false;

const inputCls =
  "h-9 w-full rounded-sm border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

function loadSettings(value: unknown): StoreSettings {
  if (!value || typeof value !== "object") return DEFAULT_SETTINGS;
  const raw = value as Partial<StoreSettings>;
  return {
    handlingFee: typeof raw.handlingFee === "number" ? raw.handlingFee : DEFAULT_SETTINGS.handlingFee,
    loyalty: {
      enabled: raw.loyalty?.enabled ?? DEFAULT_SETTINGS.loyalty.enabled,
      everyNthOrder: raw.loyalty?.everyNthOrder ?? DEFAULT_SETTINGS.loyalty.everyNthOrder,
      discountType: raw.loyalty?.discountType ?? DEFAULT_SETTINGS.loyalty.discountType,
      discountValue: raw.loyalty?.discountValue ?? DEFAULT_SETTINGS.loyalty.discountValue,
      maxDiscount: raw.loyalty?.maxDiscount ?? null,
      minPurchase: raw.loyalty?.minPurchase ?? null,
      validDays: raw.loyalty?.validDays ?? DEFAULT_SETTINGS.loyalty.validDays,
    },
  };
}

export default async function AdminPengaturanPage() {
  let settings = DEFAULT_SETTINGS;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "toko" } });
    if (row) settings = loadSettings(row.value);
  } catch {
    // DB belum siap — pakai default
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-base font-bold text-neutral-900">Pengaturan Toko</h1>
        <p className="text-xs text-neutral-400">
          Dipakai oleh checkout & program voucher loyalitas.
        </p>
      </div>

      <form action={saveSettingsAction} className="space-y-4">
        {/* Biaya penanganan */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Biaya Penanganan (payment gateway)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-w-56">
              <label className={labelCls} htmlFor="handlingFee">Nominal flat (Rp)</label>
              <input
                id="handlingFee"
                name="handlingFee"
                type="number"
                min={0}
                defaultValue={settings.handlingFee}
                className={inputCls}
              />
            </div>
            <p className="mt-2 text-[11px] text-neutral-400">
              Saat ini checkout memakai konstanta Rp2.000 di kode — nilai di sini dipakai begitu
              sprint checkout aktif.
            </p>
          </CardContent>
        </Card>

        {/* Voucher loyalitas */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Voucher Pelanggan Loyal (repeat order)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                name="loyaltyEnabled"
                defaultChecked={settings.loyalty.enabled}
                className="h-4 w-4 accent-[#ee4d2d]"
              />
              Aktifkan — beri voucher otomatis setiap order ke-N yang <em>Selesai</em>
            </label>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
                <select id="loyaltyType" name="loyaltyType" defaultValue={settings.loyalty.discountType} className={inputCls}>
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

            <p className="rounded-sm bg-shopee-soft px-3 py-2 text-[11px] leading-relaxed text-neutral-500">
              Voucher dibuat personal terikat nomor WhatsApp pelanggan (kolom <code>boundPhone</code>),
              satu kali pakai, dan tampil di halaman Lacak Pesanan begitu syarat tercapai. Checkout
              memvalidasi kecocokan nomor WA — kode tidak bisa dipakai orang lain.
            </p>
          </CardContent>
        </Card>

        <button
          type="submit"
          className="h-10 rounded-sm bg-shopee px-6 text-sm font-semibold text-white transition-colors hover:bg-shopee-dark"
        >
          Simpan Pengaturan
        </button>
      </form>
    </div>
  );
}
