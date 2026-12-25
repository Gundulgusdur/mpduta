import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { DEFAULT_SETTINGS, parseStoreSettings } from "@/lib/admin/settings";
import { CheckoutForm, type CheckoutShippingMethod } from "@/components/shop/checkout-form";

// Checkout membaca pengaturan toko & layanan kirim — blocking render.
export const instant = false;

export const metadata: Metadata = {
  title: "Checkout",
};

export default async function CheckoutPage() {
  let settings = DEFAULT_SETTINGS;
  let methods: CheckoutShippingMethod[] = [];

  try {
    const [row, ms] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: "toko" } }),
      prisma.shippingMethod.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { flatCost: "asc" }],
      }),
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
  } catch {
    // DB belum siap — pakai default
  }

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
          handlingFee={settings.handlingFee}
          freeShippingMin={settings.shipping.freeShippingMin}
          shippingNote={settings.shipping.note}
          expiryHours={settings.payment.expiryHours}
          shippingMethods={methods}
        />
      </div>
    </main>
  );
}
