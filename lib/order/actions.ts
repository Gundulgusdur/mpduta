"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { makeOrderNumber, normalizePhone } from "@/lib/format";
import { setCustomerSession } from "@/lib/customer-session";
import { DEFAULT_SETTINGS, parseStoreSettings } from "@/lib/admin/settings";
import { midtransMode } from "@/lib/midtrans";
import type { CreateOrderInput, CreateOrderResult, TransferResult } from "@/lib/order/types";

/**
 * Sprint Buat Pesanan: checkout sederhana — pelanggan pilih produk → keranjang
 * → isi alamat → buat pesanan (status Belum Bayar, batas bayar 24 jam).
 *
 * Aturan keamanan: harga TIDAK percaya dari client — dihitung ulang dari DB
 * (tier varian → tier produk → override varian → harga dasar), dan stok
 * snapshot divalidasi. ERP tetap master stok (tidak dikurangi di toko).
 */

export async function createOrderAction(
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  const items = input.items ?? [];
  if (items.length === 0) return { ok: false, error: "Keranjang kosong." };

  const name = input.recipientName?.trim() ?? "";
  const address = input.addressLine?.trim() ?? "";
  const city = input.city?.trim() ?? "";
  const phone = normalizePhone(input.recipientPhone ?? "");
  if (!name || !phone || !address || !city) {
    return { ok: false, error: "Nama, nomor WhatsApp, alamat lengkap, dan kota wajib diisi." };
  }

  try {
    const slugs = [...new Set(items.map((i) => i.slug))];
    const products = await prisma.product.findMany({
      where: { slug: { in: slugs }, isActive: true },
      include: { priceTiers: true, variants: true },
    });
    const bySlug = new Map(products.map((p) => [p.slug, p]));

    const lines: {
      productId: string;
      variantId: string | null;
      productName: string;
      variantName: string | null;
      sku: string;
      qty: number;
      unitPrice: number;
      tierMinQty: number | null;
      lineTotal: number;
      isPreOrder: boolean;
      leadTimeDays: number | null;
    }[] = [];

    for (const item of items) {
      const qty = Math.floor(Number(item.qty));
      if (!Number.isFinite(qty) || qty < 1) {
        return { ok: false, error: "Jumlah pesanan tidak valid." };
      }
      const product = bySlug.get(item.slug);
      if (!product) return { ok: false, error: "Ada produk yang sudah tidak tersedia — perbarui keranjang." };

      const variant = item.variantId
        ? product.variants.find((v) => v.id === item.variantId) ?? null
        : null;
      if (item.variantId && !variant) {
        return { ok: false, error: `Varian ${product.name} sudah tidak tersedia — perbarui keranjang.` };
      }

      const stock = variant ? variant.stock : product.stock;
      if (qty > stock) {
        return { ok: false, error: `Stok tidak cukup untuk ${product.name} (tersedia ${stock} pcs).` };
      }

      // Harga server-side: tier varian → tier produk → override varian → harga dasar
      let unitPrice =
        variant?.priceOverride !== null && variant?.priceOverride !== undefined
          ? Number(variant.priceOverride)
          : Number(product.basePrice);
      let tierMinQty: number | null = null;
      const scopedTiers = product.priceTiers
        .filter((t) => (variant ? t.variantId === variant.id : !t.variantId))
        .sort((a, b) => b.minQty - a.minQty);
      const activeTier = scopedTiers.find((t) => qty >= t.minQty);
      if (activeTier) {
        unitPrice = Number(activeTier.pricePerUnit);
        tierMinQty = activeTier.minQty;
      }

      lines.push({
        productId: product.id,
        variantId: variant?.id ?? null,
        productName: product.name,
        variantName: variant?.name ?? null,
        sku: variant?.sku ?? product.sku,
        qty,
        unitPrice,
        tierMinQty,
        lineTotal: unitPrice * qty,
        isPreOrder: product.isPreOrder,
        leadTimeDays: product.leadTimeDays,
      });
    }

    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);

    // Voucher: validasi server-side (aktif, periode, limit pakai, terikat nomor WA, min. belanja)
    const voucherCode = (input.voucherCode ?? "").trim().toUpperCase();
    let voucher: { id: string; discount: number } | null = null;
    if (voucherCode) {
      try {
        const v = await prisma.voucher.findUnique({ where: { code: voucherCode } });
        const now = new Date();
        const periodOk =
          v !== null &&
          v.isActive &&
          (v.startsAt === null || v.startsAt === undefined || v.startsAt <= now) &&
          (v.endsAt === null || v.endsAt === undefined || v.endsAt >= now);
        const usageOk =
          v !== null && (v.usageLimit === null || v.usageLimit === undefined || v.usedCount < v.usageLimit);
        const phoneOk = v !== null && (!v.boundPhone || normalizePhone(v.boundPhone) === phone);
        const minOk =
          v !== null &&
          (v.minPurchase === null || v.minPurchase === undefined || subtotal >= Number(v.minPurchase));
        if (v && periodOk && usageOk && phoneOk && minOk) {
          let disc = v.type === "PERCENT" ? (subtotal * Number(v.value)) / 100 : Number(v.value);
          if (v.maxDiscount !== null && v.maxDiscount !== undefined) {
            disc = Math.min(disc, Number(v.maxDiscount));
          }
          disc = Math.min(disc, subtotal);
          voucher = { id: v.id, discount: Math.max(0, Math.round(disc)) };
        }
      } catch {
        // tabel voucher belum ada — lewat saja
      }
    }
    const discountTotal = voucher?.discount ?? 0;

    // Pengaturan toko: biaya penanganan, gratis ongkir, batas bayar
    let settings = DEFAULT_SETTINGS;
    try {
      const setting = await prisma.siteSetting.findUnique({ where: { key: "toko" } });
      settings = parseStoreSettings(setting?.value);
    } catch {
      // pengaturan belum ada — pakai default
    }

    // Layanan pengiriman: tarif flat manual, gratis ongkir bila subtotal memenuhi syarat
    let shipping: { id: string; name: string; cost: number } | null = null;
    try {
      const methods = await prisma.shippingMethod.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { flatCost: "asc" }],
      });
      const chosen =
        methods.find((m) => m.code === (input.shippingCode ?? "").trim()) ?? methods[0] ?? null;
      if (chosen) {
        const freeMin = settings.shipping.freeShippingMin;
        const cost = freeMin !== null && subtotal >= freeMin ? 0 : Number(chosen.flatCost);
        shipping = { id: chosen.id, name: chosen.name, cost };
      }
    } catch {
      // tabel ShippingMethod belum ada — ongkos 0
    }

    const shippingCost = shipping?.cost ?? 0;
    // Biaya penanganan = fee gateway → hanya ditagih saat pembayaran online
    // (Midtrans production) aktif. Selama gateway menunggu approval / sandbox,
    // pelanggan bayar via transfer 0% sehingga fee dipaksa nol.
    const handlingFee = midtransMode() === "live" ? settings.handlingFee : 0;
    const grandTotal = subtotal - discountTotal + shippingCost + handlingFee;

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const expiredAt = new Date(Date.now() + settings.payment.expiryHours * 60 * 60 * 1000);

    let orderNumber: string | null = null;
    let createdCustomerId: string | null = null;
    for (let attempt = 0; attempt < 5 && !orderNumber; attempt++) {
      const seq = await prisma.order.count({ where: { createdAt: { gte: startOfDay } } });
      const candidate = makeOrderNumber(seq + 1 + attempt);
      try {
        const created = await prisma.$transaction(async (tx) => {
          const customer = await tx.customer.upsert({
            where: { phone },
            create: { name, phone },
            update: { name },
          });
          const order = await tx.order.create({
            data: {
              number: candidate,
              customerId: customer.id,
              status: "PENDING_PAYMENT",
              subtotal,
              discountTotal,
              shippingCost,
              shippingMethodId: shipping?.id ?? null,
              handlingFee,
              grandTotal,
              voucherId: voucher?.id ?? null,
              recipientName: name,
              recipientPhone: phone,
              addressLine: address,
              district: input.district?.trim() || null,
              city,
              province: input.province?.trim() || null,
              postalCode: input.postalCode?.trim() || "-",
              buyerNote: input.buyerNote?.trim() || null,
              paymentExpiredAt: expiredAt,
              items: {
                create: lines.map((l) => ({
                  productId: l.productId,
                  variantId: l.variantId,
                  productName: l.productName,
                  variantName: l.variantName,
                  sku: l.sku,
                  qty: l.qty,
                  unitPrice: l.unitPrice,
                  tierMinQty: l.tierMinQty,
                  lineTotal: l.lineTotal,
                  isPreOrder: l.isPreOrder,
                  leadTimeDays: l.leadTimeDays,
                })),
              },
            },
            select: { number: true, customerId: true },
          });
          return order;
        });
        orderNumber = created.number;
        createdCustomerId = created.customerId;
      } catch (err) {
        if ((err as { code?: string }).code === "P2002") continue; // nomor bentrok — coba seq berikutnya
        throw err;
      }
    }

    if (!orderNumber) return { ok: false, error: "Gagal membuat nomor pesanan — coba lagi." };

    // Sesi pelanggan: tandai perangkat ini agar "Pesanan Saya" menampilkan pesanan milik nomor WA ini.
    if (createdCustomerId) await setCustomerSession(createdCustomerId);

    if (voucher) {
      await prisma.voucher
        .update({ where: { id: voucher.id }, data: { usedCount: { increment: 1 } } })
        .catch(() => undefined);
    }

    revalidatePath("/pesanan");
    revalidatePath("/admin/pesanan");
    return { ok: true, number: orderNumber };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal membuat pesanan — coba lagi.",
    };
  }
}

/**
 * Pembeli memilih bayar via transfer bank manual (0% fee): catat Payment
 * PENDING agar admin mengonfirmasi mutasi rekening. Idempotent.
 */
export async function requestTransferAction(orderNumber: string): Promise<TransferResult> {
  const order = await prisma.order.findUnique({
    where: { number: orderNumber.trim() },
    include: { payments: true },
  });
  if (!order) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (order.status !== "PENDING_PAYMENT") {
    return { ok: false, error: "Pesanan ini tidak menunggu pembayaran." };
  }

  const existing = order.payments.find((p) => p.method === "transfer_manual");
  if (existing?.status === "PAID") {
    return { ok: true, message: "Transfer sudah dicatat & dikonfirmasi admin." };
  }
  if (existing) {
    return { ok: true, message: "Transfer sudah dicatat — menunggu konfirmasi admin." };
  }

  await prisma.payment.create({
    data: {
      orderId: order.id,
      method: "transfer_manual",
      amount: order.grandTotal,
      status: "PENDING",
    },
  });
  return {
    ok: true,
    message: "Transfer dicatat — admin mengonfirmasi setelah dana masuk (maks. 1×24 jam).",
  };
}
