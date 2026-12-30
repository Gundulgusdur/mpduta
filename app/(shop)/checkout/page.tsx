import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import { DEFAULT_SETTINGS, parseStoreSettings } from "@/lib/admin/settings";
import { midtransMode } from "@/lib/midtrans";
import { CheckoutForm, type CheckoutShippingMethod, type CheckoutVoucher } from "@/components/shop/checkout-form";

// Checkout membaca pengaturan toko & layanan kirim — blocking render.
export const instant = false;

export const metadata: Metadata = {
  title: "Checkout",
};

function voucherText(v: {
  type: string;
  value: unknown;
  minPurchase: unknown;
  maxDiscount: unknown;
}): string {
  const val = Number(v.value);
  const base = v.type === "PERCENT" ? `Diskon ${val}%` : `Potongan ${formatIDR(val)}`;
  const max =
    v.maxDiscount !== null && v.maxDiscount !== undefined
      ? ` s.d. ${formatIDR(Number(v.maxDiscount))}`
      : "";
  const min =
    v.minPurchase !== null && v.minPurchase !== undefined
      ? ` · min ${formatIDR(Number(v.minPurchase))}`
      : "";
  return `${base}${max}${min}`;
}

export default async function CheckoutPage() {
  let settings = DEFAULT_SETTINGS;
  let methods: CheckoutShippingMethod[] = [];
  let vouchers: CheckoutVoucher[] = [];

  try {
    const [row, ms, vs] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: "toko" } }),
      prisma.shippingMethod.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { flatCost: "asc" }],
      }),
      prisma.voucher.findMany({ where: { isActive: true }, orderBy: { createdAt: "asc" } }),
    ]);
    settings = parseStoreSettings(row?.value);
    methods = ms.map((m) => ({
      code: m.code,
      name: m.name,
      courier: m.courier,
      service: m.service,
      description: m.description,
      flatCost: Number(m.flatCost),
      etaMinDays: m.etaMinDays,
      etaMaxDays: m.etaMaxDays,
    }));
    const now = new Date();
    vouchers = vs
      .filter((v) => (!v.startsAt || v.startsAt <= now) && (!v.endsAt || v.endsAt >= now))
      .filter((v) => v.usageLimit === null || v.usedCount < v.usageLimit)
      .map((v) => ({
        code: v.code,
        type: v.type,
        value: Number(v.value),
        minPurchase: v.minPurchase === null ? null : Number(v.minPurchase),
        maxDiscount: v.maxDiscount === null ? null : Number(v.maxDiscount),
        boundPhone: v.boundPhone,
        label: voucherText(v),
      }));
  } catch {
    // DB belum siap — pakai default
  }

  // Pembayaran online hanya dianggap aktif saat Midtrans production;
  // selain itu transfer bank 0% adalah jalur utama dan fee gateway dinolkan.
  const onlinePayment = midtransMode() === "live";

  return (
    <main className="mx-auto max-w-6xl px-3 py-3 sm:px-4 sm:py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold text-neutral-900">Checkout</h1>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-shopee-light px-2.5 py-1 text-[11px] font-medium text-shopee">
          🛡️ Garansi retur 3×24 jam · Desain via WhatsApp
        </span>
      </div>
      <div className="mt-3">
        <CheckoutForm
          onlinePayment={onlinePayment}
          handlingFee={onlinePayment ? settings.handlingFee : 0}
          freeShippingMin={settings.shipping.freeShippingMin}
          shippingNote={settings.shipping.note}
          expiryHours={settings.payment.expiryHours}
          shippingMethods={methods}
          vouchers={vouchers}
        />
      </div>
    </main>
  );
}
