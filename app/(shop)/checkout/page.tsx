import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { DEFAULT_SETTINGS } from "@/lib/admin/settings";
import { CheckoutForm } from "@/components/shop/checkout-form";

// Checkout membaca pengaturan toko — blocking render.
export const instant = false;

export const metadata: Metadata = {
  title: "Checkout",
};

export default async function CheckoutPage() {
  let handlingFee = DEFAULT_SETTINGS.handlingFee;
  try {
    const setting = await prisma.siteSetting.findUnique({ where: { key: "toko" } });
    const value = setting?.value as { handlingFee?: number } | null | undefined;
    if (typeof value?.handlingFee === "number") handlingFee = value.handlingFee;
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
        <CheckoutForm handlingFee={handlingFee} />
      </div>
    </main>
  );
}
