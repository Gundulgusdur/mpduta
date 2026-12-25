"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_SETTINGS, type StoreSettings } from "@/lib/admin/settings";
import {
  ADMIN_COOKIE_NAME,
  checkLoginRateLimit,
  createSessionToken,
  isAdmin,
  verifyAdminPassword,
} from "@/lib/admin/auth";

// ─── Auth ───────────────────────────────────────────────────────────────────

export interface LoginState {
  error?: string;
}

export async function loginAction(
  _prev: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  if (!(await checkLoginRateLimit())) {
    return { error: "Terlalu banyak percobaan — tunggu 15 menit." };
  }
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: "Masukkan password admin." };

  let ok = false;
  try {
    ok = verifyAdminPassword(password);
  } catch {
    return { error: "ADMIN_PASSWORD / ADMIN_SESSION_SECRET belum diisi di .env." };
  }
  if (!ok) return { error: "Password salah." };

  const { token, maxAge } = createSessionToken();
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE_NAME);
  redirect("/admin/login");
}

// ─── Produk ─────────────────────────────────────────────────────────────────

const numOrNull = (v: FormDataEntryValue | null): number | null => {
  const s = String(v ?? "").trim().replace(/[^\d.-]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export async function saveProductAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) redirect("/admin/produk");

  const categoryId = String(formData.get("categoryId") ?? "");
  await prisma.product.update({
    where: { id },
    data: {
      name: String(formData.get("name") ?? product.name).trim() || product.name,
      description: String(formData.get("description") ?? "").trim() || null,
      categoryId: categoryId || null,
      basePrice: numOrNull(formData.get("basePrice")) ?? product.basePrice,
      unitLabel: String(formData.get("unitLabel") ?? "").trim() || product.unitLabel || "pcs",
      isPreOrder: formData.get("isPreOrder") === "on",
      leadTimeDays: numOrNull(formData.get("leadTimeDays")),
      stock: numOrNull(formData.get("stock")) ?? product.stock,
      isActive: formData.get("isActive") === "on",
    },
  });

  // Varian: stok & override harga
  const variantIds = formData.getAll("variantId").map(String);
  const variantStocks = formData.getAll("variantStock").map(String);
  const variantPrices = formData.getAll("variantPrice").map(String);
  for (let i = 0; i < variantIds.length; i++) {
    const stock = numOrNull(variantStocks[i]);
    const override = numOrNull(variantPrices[i]);
    await prisma.productVariant.updateMany({
      where: { id: variantIds[i], productId: id },
      data: {
        ...(stock !== null ? { stock } : {}),
        priceOverride: override,
      },
    });
  }

  // Tier harga level produk (variantId null): ganti semua sesuai form
  await prisma.priceTier.deleteMany({ where: { productId: id, variantId: null } });
  const tierMin = formData.getAll("tierMinQty").map(String);
  const tierPrice = formData.getAll("tierPrice").map(String);
  const tierRows: { minQty: number; pricePerUnit: number }[] = [];
  for (let i = 0; i < tierMin.length; i++) {
    const minQty = numOrNull(tierMin[i]);
    const price = numOrNull(tierPrice[i]);
    if (minQty !== null && price !== null && minQty > 0) tierRows.push({ minQty, pricePerUnit: price });
  }
  if (tierRows.length > 0) {
    await prisma.priceTier.createMany({
      data: tierRows.map((t) => ({ productId: id, variantId: null, ...t })),
    });
  }

  // Gambar: hapus yang tidak dicentang, tambah URL baru bila diisi
  const keptIds = formData.getAll("imageKeep").map(String);
  if (keptIds.length > 0) {
    await prisma.productImage.deleteMany({ where: { productId: id, id: { notIn: keptIds } } });
  } else {
    await prisma.productImage.deleteMany({ where: { productId: id } });
  }
  const newUrl = String(formData.get("newImageUrl") ?? "").trim();
  if (newUrl) {
    const count = await prisma.productImage.count({ where: { productId: id } });
    await prisma.productImage.create({ data: { productId: id, url: newUrl, position: count } });
  }

  revalidatePath("/admin/produk");
  revalidatePath("/");
  redirect(`/admin/produk/${id}?tersimpan=1`);
}

export async function toggleProductActiveAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  const product = await prisma.product.findUnique({ where: { id }, select: { isActive: true } });
  if (product) {
    await prisma.product.update({ where: { id }, data: { isActive: active ?? !product.isActive } });
  }
  revalidatePath("/admin/produk");
  revalidatePath("/");
}

// ─── Pesanan ────────────────────────────────────────────────────────────────

const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "AWAITING_DESIGN",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
] as const;

export async function saveOrderAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) return;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) redirect("/admin/pesanan");

  await prisma.order.update({
    where: { id },
    data: {
      status: status as (typeof ORDER_STATUSES)[number],
      courierCode: String(formData.get("courierCode") ?? "").trim() || null,
      courierService: String(formData.get("courierService") ?? "").trim() || null,
      trackingNumber: String(formData.get("trackingNumber") ?? "").trim() || null,
    },
  });
  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${id}`);
  revalidatePath("/pesanan");
}

// ─── Voucher ────────────────────────────────────────────────────────────────

export async function createVoucherAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!code) return;
  const type = String(formData.get("type") ?? "PERCENT") === "FIXED" ? "FIXED" : "PERCENT";
  const value = numOrNull(formData.get("value"));
  if (value === null || value <= 0) return;

  const endsAtRaw = String(formData.get("endsAt") ?? "").trim();
  const endsAt = endsAtRaw ? new Date(endsAtRaw) : null;

  try {
    await prisma.voucher.create({
      data: {
        code,
        type,
        value,
        minPurchase: numOrNull(formData.get("minPurchase")),
        maxDiscount: numOrNull(formData.get("maxDiscount")),
        usageLimit: numOrNull(formData.get("usageLimit")),
        boundPhone: String(formData.get("boundPhone") ?? "").replace(/\D/g, "") || null,
        endsAt: endsAt && !Number.isNaN(endsAt.getTime()) ? endsAt : null,
        isActive: true,
      },
    });
  } catch {
    // kode duplikat — abaikan (sudah ada)
  }
  revalidatePath("/admin/voucher");
  revalidatePath("/");
}

export async function toggleVoucherAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const voucher = await prisma.voucher.findUnique({ where: { id } });
  if (voucher) {
    await prisma.voucher.update({ where: { id }, data: { isActive: !voucher.isActive } });
  }
  revalidatePath("/admin/voucher");
  revalidatePath("/");
}

export async function deleteVoucherAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  try {
    await prisma.voucher.delete({ where: { id } });
  } catch {
    // voucher dipakai pesanan — nonaktifkan saja
    await prisma.voucher.update({ where: { id }, data: { isActive: false } }).catch(() => {});
  }
  revalidatePath("/admin/voucher");
  revalidatePath("/");
}

// ─── Pengaturan toko (SiteSetting "toko") ───────────────────────────────────

export async function saveSettingsAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const settings: StoreSettings = {
    handlingFee: numOrNull(formData.get("handlingFee")) ?? DEFAULT_SETTINGS.handlingFee,
    loyalty: {
      enabled: formData.get("loyaltyEnabled") === "on",
      everyNthOrder: numOrNull(formData.get("everyNthOrder")) ?? 5,
      discountType: String(formData.get("loyaltyType") ?? "") === "FIXED" ? "FIXED" : "PERCENT",
      discountValue: numOrNull(formData.get("loyaltyValue")) ?? 5,
      maxDiscount: numOrNull(formData.get("loyaltyMaxDiscount")),
      minPurchase: numOrNull(formData.get("loyaltyMinPurchase")),
      validDays: numOrNull(formData.get("loyaltyValidDays")) ?? 45,
    },
  };

  await prisma.siteSetting.upsert({
    where: { key: "toko" },
    create: { key: "toko", value: settings as unknown as Prisma.InputJsonValue },
    update: { value: settings as unknown as Prisma.InputJsonValue },
  });

  revalidatePath("/admin/pengaturan");
  revalidatePath("/");
}
