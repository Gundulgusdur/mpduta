"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeImageUrl, slugify } from "@/lib/format";
import {
  MAX_IMAGE_SOURCE_BYTES,
  MediaUploadError,
  deleteMediaIfUnused,
  saveImageToDb,
} from "@/lib/media";
import {
  DEFAULT_SETTINGS,
  parseStoreSettings,
  parseStoreProfile,
  parseHomeContent,
  parseSiteDisplay,
  usableLogoUrl,
} from "@/lib/admin/settings";
import { parseObjectList, parseSections, parseStringList } from "@/lib/home-sections";
import { parseBottomNav, parseNavLinks } from "@/lib/nav";
import { normalizeMapsEmbed, normalizeMapsLink } from "@/lib/maps";
import {
  ADMIN_COOKIE_NAME,
  authenticateAdmin,
  checkLoginGate,
  clearLoginFailures,
  createSessionToken,
  ensureBootstrapAdmin,
  getClientIp,
  hashIp,
  isAdmin,
  logAdminLogin,
  recordLoginFailure,
} from "@/lib/admin/auth";

// ─── Auth ───────────────────────────────────────────────────────────────────

export interface LoginState {
  error?: string;
}

export async function loginAction(
  _prev: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Masukkan username dan password admin." };

  const ipHash = hashIp(await getClientIp());

  // Cek blokir per akun & per IP sebelum memeriksa kredensial.
  const gate = await checkLoginGate(username, ipHash);
  if (gate.blocked) {
    await logAdminLogin({ username, ipHash, result: "LOCKED" });
    return {
      error: `Terlalu banyak percobaan. Coba lagi dalam ${gate.retryMinutes} menit.`,
    };
  }

  // Akun OWNER pertama dibuat dari env saat tabel AdminUser masih kosong.
  try {
    await ensureBootstrapAdmin();
  } catch {
    return { error: "ADMIN_PASSWORD / ADMIN_SESSION_SECRET belum diisi di .env." };
  }

  let admin = null;
  try {
    admin = await authenticateAdmin(username, password);
  } catch {
    return { error: "Gagal memeriksa kredensial — coba lagi." };
  }

  if (!admin) {
    const fail = await recordLoginFailure(username, ipHash);
    await logAdminLogin({ username, ipHash, result: fail.blocked ? "LOCKED" : "FAILED" });
    if (fail.blocked) {
      return {
        error: `Terlalu banyak percobaan. Coba lagi dalam ${fail.retryMinutes} menit.`,
      };
    }
    // Pesan generik — jangan membocorkan apakah username terdaftar.
    return { error: "Username atau password salah." };
  }

  await clearLoginFailures(username, ipHash);
  try {
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });
  } catch {
    // metadata login tidak boleh menggagalkan sesi
  }
  await logAdminLogin({ username, ipHash, result: "SUCCESS", userId: admin.id });

  let session: { token: string; maxAge: number };
  try {
    session = createSessionToken(admin.id, admin.sessionVersion);
  } catch {
    return { error: "ADMIN_SESSION_SECRET belum diisi di .env." };
  }
  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: session.maxAge,
  });
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE_NAME);
  redirect("/admin/login");
}

// ─── Util internal ──────────────────────────────────────────────────────────

const numOrNull = (v: FormDataEntryValue | null): number | null => {
  const s = String(v ?? "").trim().replace(/[^\d.-]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** Tambah / ganti query param pada URL relatif. */
function withParam(url: string, key: string, value: string): string {
  const u = new URL(url, "http://lokal");
  u.searchParams.set(key, value);
  return `${u.pathname}${u.search}`;
}

function safeProductBack(raw: unknown): string {
  const back = String(raw ?? "/admin/produk");
  return back.startsWith("/admin/produk") ? back : "/admin/produk";
}

async function uniqueProductSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || "produk";
  let slug = root;
  let n = 2;
  for (;;) {
    const found = await prisma.product.findFirst({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    });
    if (!found) return slug;
    slug = `${root}-${n++}`;
  }
}

async function uniqueManualSku(): Promise<string> {
  let n = 1;
  for (;;) {
    const sku = `DS-MNL-${String(n).padStart(3, "0")}`;
    const found = await prisma.product.findUnique({ where: { sku }, select: { id: true } });
    if (!found) return sku;
    n += 1;
  }
}

// ─── Produk ─────────────────────────────────────────────────────────────────

export async function saveProductAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const product = await prisma.product.findUnique({
    where: { id },
    include: { variants: { select: { id: true, isActive: true } } },
  });
  if (!product) redirect("/admin/produk");

  const categoryId = String(formData.get("categoryId") ?? "");
  try {
    await prisma.product.update({
      where: { id },
      data: {
        name: String(formData.get("name") ?? product.name).trim() || product.name,
        description: String(formData.get("description") ?? "").trim() || null,
        categoryId: categoryId || null,
        basePrice: Math.max(0, numOrNull(formData.get("basePrice")) ?? Number(product.basePrice)),
        unitLabel: String(formData.get("unitLabel") ?? "").trim() || product.unitLabel || "pcs",
        isPreOrder: formData.get("isPreOrder") === "on",
        leadTimeDays: numOrNull(formData.get("leadTimeDays")),
        stock: Math.max(0, numOrNull(formData.get("stock")) ?? product.stock),
        isActive: formData.get("isActive") === "on",
        showInHome: formData.get("showInHome") === "on",
        sortOrder: Math.max(0, Math.round(numOrNull(formData.get("sortOrder")) ?? product.sortOrder)),
      },
    });
  } catch {
    redirect(`/admin/produk/${id}?galat=simpan`);
  }

  // ── Varian: update yang ada, tambah baru, hapus/nonaktifkan yang dibuang
  const vKeys = formData.getAll("variantKey").map(String);
  const vIds = formData.getAll("variantId").map(String);
  const vNames = formData.getAll("variantName").map(String);
  const vSkus = formData.getAll("variantSku").map(String);
  const vStocks = formData.getAll("variantStock").map(String);
  const vPrices = formData.getAll("variantPrice").map(String);

  const existingIds = new Set(product.variants.map((v) => v.id));
  const submittedExistingIds = new Set<string>();

  const parseVariantTiers = (key: string) => {
    const mins = formData.getAll(`vtierMin_${key}`).map(String);
    const prices = formData.getAll(`vtierPrice_${key}`).map(String);
    const rows: { minQty: number; pricePerUnit: number }[] = [];
    for (let i = 0; i < mins.length; i++) {
      const minQty = numOrNull(mins[i]);
      const price = numOrNull(prices[i]);
      if (minQty !== null && price !== null && minQty > 0) rows.push({ minQty, pricePerUnit: price });
    }
    return rows;
  };

  for (let i = 0; i < vKeys.length; i++) {
    const key = vKeys[i];
    const vid = vIds[i] || null;
    const name = (vNames[i] ?? "").trim();
    if (!name) continue;
    const stock = numOrNull(vStocks[i]);
    const price = numOrNull(vPrices[i]);
    const tiers = parseVariantTiers(key);

    if (vid && existingIds.has(vid)) {
      submittedExistingIds.add(vid);
      try {
        await prisma.productVariant.update({
          where: { id: vid },
          data: {
            name,
            ...(stock !== null ? { stock: Math.max(0, stock) } : {}),
            priceOverride: price,
            isActive: true,
          },
        });
        await prisma.priceTier.deleteMany({ where: { variantId: vid } });
        if (tiers.length > 0) {
          await prisma.priceTier.createMany({
            data: tiers.map((t) => ({ productId: id, variantId: vid, ...t })),
          });
        }
      } catch {
        // nama bentrok dengan varian lain — lewati
      }
    } else {
      let sku = (vSkus[i] ?? "").trim().toUpperCase();
      if (!sku) {
        let n = product.variants.length + 1;
        for (;;) {
          const candidate = `${product.sku}-V${n++}`;
          const found = await prisma.productVariant.findUnique({
            where: { sku: candidate },
            select: { id: true },
          });
          if (!found) {
            sku = candidate;
            break;
          }
        }
      } else {
        const found = await prisma.productVariant.findUnique({
          where: { sku },
          select: { id: true },
        });
        if (found) continue;
      }
      try {
        const created = await prisma.productVariant.create({
          data: {
            productId: id,
            sku,
            name,
            stock: Math.max(0, stock ?? 0),
            priceOverride: price,
            isActive: true,
          },
        });
        if (tiers.length > 0) {
          await prisma.priceTier.createMany({
            data: tiers.map((t) => ({ productId: id, variantId: created.id, ...t })),
          });
        }
      } catch {
        // nama bentrok — lewati
      }
    }
  }

  for (const v of product.variants) {
    if (submittedExistingIds.has(v.id)) continue;
    try {
      await prisma.productVariant.delete({ where: { id: v.id } });
    } catch {
      // sudah dipakai pesanan/bundle → nonaktifkan saja
      await prisma.productVariant.update({ where: { id: v.id }, data: { isActive: false } }).catch(() => {});
    }
  }

  // ── Tier harga level produk (variantId null): ganti semua sesuai form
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

  // ── Foto: daftar URL dari form (URL GitHub /blob/ dinormalkan ke raw) + file upload (database)
  const urls = formData
    .getAll("imageUrl")
    .map((v) => normalizeImageUrl(String(v)))
    .filter(Boolean);
  const files = formData
    .getAll("imageFiles")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const uploadedUrls: string[] = [];
  if (files.length > 0) {
    if (files.length > 6) redirect(`/admin/produk/${id}?galat=foto-banyak`);
    if (files.some((f) => f.size > MAX_IMAGE_SOURCE_BYTES || !f.type.startsWith("image/"))) {
      redirect(`/admin/produk/${id}?galat=foto`);
    }
    try {
      for (const f of files) uploadedUrls.push(await saveImageToDb(f));
    } catch (err) {
      const code = err instanceof MediaUploadError && err.code === "foto" ? "foto" : "upload";
      redirect(`/admin/produk/${id}?galat=${code}`);
    }
  }

  const allUrls = [...urls, ...uploadedUrls].slice(0, 12);
  const kept = new Set(allUrls);
  const oldImages = await prisma.productImage.findMany({
    where: { productId: id, variantId: null },
    select: { url: true },
  });
  await prisma.productImage.deleteMany({ where: { productId: id, variantId: null } });
  if (allUrls.length > 0) {
    await prisma.productImage.createMany({
      data: allUrls.map((url, i) => ({ productId: id, variantId: null, url, position: i })),
    });
  }
  // Bersihkan media lama / unggahan yang terpotong batas 12 foto bila tak terpakai lagi.
  await deleteMediaIfUnused([
    ...oldImages.map((i) => i.url).filter((u) => !kept.has(u)),
    ...uploadedUrls.filter((u) => !kept.has(u)),
  ]);

  revalidatePath("/admin/produk");
  revalidatePath(`/admin/produk/${id}`);
  revalidatePath("/");
  revalidatePath(`/produk/${product.slug}`);
  redirect(`/admin/produk/${id}?tersimpan=1`);
}

/**
 * Tambah produk satu langkah: informasi dasar + varian + tier harga + foto
 * (file Vercel Blob / URL) — nama field sama dengan form edit sehingga
 * ProductCreateForm & ProductEditForm memakai parser yang identik.
 */
export async function createProductAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/admin/produk/tambah?galat=nama");

  let sku = String(formData.get("sku") ?? "").trim().toUpperCase();
  if (sku) {
    const found = await prisma.product.findUnique({ where: { sku }, select: { id: true } });
    if (found) redirect("/admin/produk/tambah?galat=sku");
  } else {
    sku = await uniqueManualSku();
  }

  const slug = await uniqueProductSlug(name);
  const categoryId = String(formData.get("categoryId") ?? "").trim() || null;

  let createdId: string;
  try {
    const created = await prisma.product.create({
      data: {
        sku,
        name,
        slug,
        description: String(formData.get("description") ?? "").trim() || null,
        categoryId,
        basePrice: Math.max(0, numOrNull(formData.get("basePrice")) ?? 0),
        unitLabel: String(formData.get("unitLabel") ?? "").trim() || "pcs",
        stock: Math.max(0, numOrNull(formData.get("stock")) ?? 0),
        isPreOrder: formData.get("isPreOrder") === "on",
        leadTimeDays: numOrNull(formData.get("leadTimeDays")),
        isActive: formData.get("isActive") === "on",
        showInHome: formData.get("showInHome") === "on",
        sortOrder: Math.max(0, Math.round(numOrNull(formData.get("sortOrder")) ?? 0)),
      },
      select: { id: true },
    });
    createdId = created.id;
  } catch {
    redirect("/admin/produk/tambah?galat=simpan");
  }

  // ── Varian (opsional)
  const vKeys = formData.getAll("variantKey").map(String);
  const vNames = formData.getAll("variantName").map(String);
  const vSkus = formData.getAll("variantSku").map(String);
  const vStocks = formData.getAll("variantStock").map(String);
  const vPrices = formData.getAll("variantPrice").map(String);

  const parseVariantTiers = (key: string) => {
    const mins = formData.getAll(`vtierMin_${key}`).map(String);
    const prices = formData.getAll(`vtierPrice_${key}`).map(String);
    const rows: { minQty: number; pricePerUnit: number }[] = [];
    for (let i = 0; i < mins.length; i++) {
      const minQty = numOrNull(mins[i]);
      const price = numOrNull(prices[i]);
      if (minQty !== null && price !== null && minQty > 0) rows.push({ minQty, pricePerUnit: price });
    }
    return rows;
  };

  for (let i = 0; i < vKeys.length; i++) {
    const variantName = (vNames[i] ?? "").trim();
    if (!variantName) continue;
    const stock = numOrNull(vStocks[i]);
    const price = numOrNull(vPrices[i]);
    const tiers = parseVariantTiers(vKeys[i]);

    let vSku = (vSkus[i] ?? "").trim().toUpperCase();
    if (vSku) {
      const found = await prisma.productVariant.findUnique({
        where: { sku: vSku },
        select: { id: true },
      });
      if (found) continue; // SKU bentrok — lewati
    } else {
      let n = i + 1;
      for (;;) {
        const candidate = `${sku}-V${n++}`;
        const found = await prisma.productVariant.findUnique({
          where: { sku: candidate },
          select: { id: true },
        });
        if (!found) {
          vSku = candidate;
          break;
        }
      }
    }

    try {
      const variant = await prisma.productVariant.create({
        data: {
          productId: createdId,
          sku: vSku,
          name: variantName,
          stock: Math.max(0, stock ?? 0),
          priceOverride: price,
          isActive: true,
        },
      });
      if (tiers.length > 0) {
        await prisma.priceTier.createMany({
          data: tiers.map((t) => ({ productId: createdId, variantId: variant.id, ...t })),
        });
      }
    } catch {
      // nama bentrok dengan varian lain — lewati
    }
  }

  // ── Tier harga level produk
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
      data: tierRows.map((t) => ({ productId: createdId, variantId: null, ...t })),
    });
  }

  // ── Foto: daftar URL (URL GitHub /blob/ dinormalkan ke raw) + file upload (database)
  const urls = formData
    .getAll("imageUrl")
    .map((v) => normalizeImageUrl(String(v)))
    .filter(Boolean);
  const files = formData
    .getAll("imageFiles")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const uploadedUrls: string[] = [];
  if (files.length > 0) {
    if (files.length > 6) redirect(`/admin/produk/${createdId}?galat=foto-banyak`);
    if (files.some((f) => f.size > MAX_IMAGE_SOURCE_BYTES || !f.type.startsWith("image/"))) {
      redirect(`/admin/produk/${createdId}?galat=foto`);
    }
    try {
      for (const f of files) uploadedUrls.push(await saveImageToDb(f));
    } catch (err) {
      const code = err instanceof MediaUploadError && err.code === "foto" ? "foto" : "upload";
      redirect(`/admin/produk/${createdId}?galat=${code}`);
    }
  }

  const allUrls = [...urls, ...uploadedUrls].slice(0, 12);
  const kept = new Set(allUrls);
  if (allUrls.length > 0) {
    await prisma.productImage.createMany({
      data: allUrls.map((url, i) => ({ productId: createdId, variantId: null, url, position: i })),
    });
  }
  await deleteMediaIfUnused(uploadedUrls.filter((u) => !kept.has(u)));

  revalidatePath("/admin/produk");
  revalidatePath("/");
  redirect(`/admin/produk/${createdId}?tersimpan=1`);
}

/**
 * Duplikat produk: salin info dasar, varian (+tier per varian), tier level
 * produk, dan foto (URL dipakai ulang — tanpa re-upload Blob). SKU produk,
 * SKU varian, dan slug dibuat unik otomatis. Salinan lahir TERSEMBUNYI dari
 * toko agar owner melengkapi harga/stok/foto dulu lalu mengaktifkannya.
 */
export async function duplicateProductAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const source = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        include: { priceTiers: true },
      },
      priceTiers: true,
      images: { where: { variantId: null }, orderBy: { position: "asc" } },
    },
  });
  if (!source) redirect("/admin/produk");

  // SKU unik: CUP-240 → CUP-240-SALINAN, lalu -SALINAN-2, -SALINAN-3, …
  const baseSku = `${source.sku}-SALINAN`.toUpperCase().slice(0, 44);
  let sku = baseSku;
  for (let n = 2; ; n++) {
    const found = await prisma.product.findUnique({ where: { sku }, select: { id: true } });
    if (!found) break;
    sku = `${baseSku}-${n}`.slice(0, 44);
  }

  const uniqueVariantSku = async (base: string): Promise<string> => {
    const root = `${base}-SALINAN`.toUpperCase().slice(0, 44);
    let candidate = root;
    let n = 2;
    while (await prisma.productVariant.findUnique({ where: { sku: candidate }, select: { id: true } })) {
      candidate = `${root}-${n++}`;
    }
    return candidate;
  };

  const created = await prisma.product.create({
    data: {
      sku,
      externalRef: source.externalRef,
      name: `${source.name} (Salinan)`,
      slug: await uniqueProductSlug(`${source.name} salinan`),
      description: source.description,
      categoryId: source.categoryId,
      basePrice: source.basePrice,
      unitLabel: source.unitLabel ?? "pcs",
      isPreOrder: source.isPreOrder,
      leadTimeDays: source.leadTimeDays,
      isActive: false, // salinan menunggu dilengkapi lalu diaktifkan
      showInHome: false,
      sortOrder: source.sortOrder,
      stock: source.stock,
    },
    select: { id: true },
  });

  // Tier level produk (variantId null)
  const productTiers = source.priceTiers.filter((t) => !t.variantId);
  if (productTiers.length > 0) {
    await prisma.priceTier.createMany({
      data: productTiers.map((t) => ({
        productId: created.id,
        minQty: t.minQty,
        pricePerUnit: t.pricePerUnit,
      })),
    });
  }

  // Varian (+ tier grosir khusus varian masing-masing)
  for (const v of source.variants) {
    const variant = await prisma.productVariant.create({
      data: {
        productId: created.id,
        sku: await uniqueVariantSku(v.sku),
        name: v.name,
        stock: v.stock,
        priceOverride: v.priceOverride,
        isActive: true,
      },
      select: { id: true },
    });
    if (v.priceTiers.length > 0) {
      await prisma.priceTier.createMany({
        data: v.priceTiers.map((t) => ({
          productId: created.id,
          variantId: variant.id,
          minQty: t.minQty,
          pricePerUnit: t.pricePerUnit,
        })),
      });
    }
  }

  // Foto — URL dipakai ulang (tanpa re-upload Blob)
  if (source.images.length > 0) {
    await prisma.productImage.createMany({
      data: source.images.map((img, i) => ({
        productId: created.id,
        variantId: null,
        url: img.url,
        position: i,
      })),
    });
  }

  revalidatePath("/admin/produk");
  revalidatePath("/");
  redirect(`/admin/produk/${created.id}?tersimpan=1&duplikat=1`);
}

export async function toggleProductActiveAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  const product = await prisma.product.findUnique({ where: { id }, select: { isActive: true } });
  if (product) {
    await prisma.product.update({
      where: { id },
      data: { isActive: active === true ? true : false },
    });
  }
  revalidatePath("/admin/produk");
  revalidatePath("/");
}

export async function bulkProductAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const back = safeProductBack(formData.get("back"));
  const ids = formData.getAll("ids").map(String).filter(Boolean);
  const aksi = String(formData.get("aksi") ?? "");
  if (ids.length === 0) redirect(withParam(back, "galat", "pilih-produk"));

  if (aksi === "aktifkan" || aksi === "nonaktifkan") {
    await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { isActive: aksi === "aktifkan" },
    });
  } else if (aksi === "home-on" || aksi === "home-off") {
    await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { showInHome: aksi === "home-on" },
    });
  } else if (aksi === "kategori") {
    const categoryId = String(formData.get("bulkCategoryId") ?? "").trim() || null;
    await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { categoryId },
    });
  } else if (aksi === "harga") {
    const pct = numOrNull(formData.get("bulkPercent"));
    if (pct === null || pct === 0) redirect(withParam(back, "galat", "persen"));
    const products = await prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, basePrice: true },
    });
    for (const p of products) {
      const next = Math.max(0, Math.round(Number(p.basePrice) * (1 + pct / 100)));
      await prisma.product.update({ where: { id: p.id }, data: { basePrice: next } });
    }
  } else {
    redirect(withParam(back, "galat", "aksi"));
  }

  revalidatePath("/admin/produk");
  revalidatePath("/");
  redirect(withParam(back, "pesan", `${ids.length} produk diperbarui`));
}

// ─── Kategori ───────────────────────────────────────────────────────────────

async function uniqueCategorySlug(name: string): Promise<string> {
  const root = slugify(name) || "kategori";
  let slug = root;
  let n = 2;
  for (;;) {
    const found = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
    if (!found) return slug;
    slug = `${root}-${n++}`;
  }
}

export async function createCategoryAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/admin/kategori?galat=nama");
  const slug = await uniqueCategorySlug(name);
  try {
    await prisma.category.create({ data: { name, slug } });
  } catch {
    redirect("/admin/kategori?galat=simpan");
  }
  revalidatePath("/admin/kategori");
  revalidatePath("/");
  redirect("/admin/kategori?pesan=Kategori ditambahkan");
}

export async function renameCategoryAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) redirect("/admin/kategori?galat=nama");
  const isActive = formData.get("isActive") === "on";
  const sortOrder = Math.max(0, Math.round(numOrNull(formData.get("sortOrder")) ?? 0));
  try {
    await prisma.category.update({ where: { id }, data: { name, isActive, sortOrder } });
  } catch {
    redirect("/admin/kategori?galat=simpan");
  }
  revalidatePath("/admin/kategori");
  revalidatePath("/");
  redirect("/admin/kategori?pesan=Nama kategori diperbarui");
}

export async function deleteCategoryAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/kategori");
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) redirect("/admin/kategori?galat=masih-dipakai");
  try {
    await prisma.category.delete({ where: { id } });
  } catch {
    redirect("/admin/kategori?galat=simpan");
  }
  revalidatePath("/admin/kategori");
  revalidatePath("/");
  redirect("/admin/kategori?pesan=Kategori dihapus");
}

// ─── Bundle / Paket ─────────────────────────────────────────────────────────

export async function saveBundleAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const price = numOrNull(formData.get("price"));
  if (!name || price === null || price < 0) {
    redirect(id ? `/admin/bundle/${id}?galat=data` : "/admin/bundle/baru?galat=data");
  }

  const productIds = formData.getAll("itemProductId").map(String);
  const variantIds = formData.getAll("itemVariantId").map(String);
  const qtys = formData.getAll("itemQty").map(String);
  const items: { productId: string; variantId: string | null; qty: number }[] = [];
  for (let i = 0; i < productIds.length; i++) {
    const productId = productIds[i];
    const qty = numOrNull(qtys[i] ?? null);
    if (!productId || qty === null || qty < 1) continue;
    items.push({
      productId,
      variantId: (variantIds[i] ?? "").trim() || null,
      qty: Math.floor(qty),
    });
  }
  if (items.length === 0) {
    redirect(id ? `/admin/bundle/${id}?galat=item` : "/admin/bundle/baru?galat=item");
  }

  const data = {
    name,
    description: String(formData.get("description") ?? "").trim() || null,
    price,
    isActive: formData.get("isActive") === "on",
  };

  let bundleId = id;
  try {
    if (id) {
      await prisma.bundle.update({ where: { id }, data });
      await prisma.bundleItem.deleteMany({ where: { bundleId: id } });
    } else {
      const base = slugify(name) || "paket";
      let slug = base;
      let n = 2;
      for (;;) {
        const found = await prisma.bundle.findUnique({ where: { slug }, select: { id: true } });
        if (!found) break;
        slug = `${base}-${n++}`;
      }
      const created = await prisma.bundle.create({ data: { ...data, slug }, select: { id: true } });
      bundleId = created.id;
    }
    await prisma.bundleItem.createMany({
      data: items.map((it) => ({ bundleId, ...it })),
    });
  } catch {
    redirect(id ? `/admin/bundle/${id}?galat=simpan` : "/admin/bundle/baru?galat=simpan");
  }

  revalidatePath("/admin/bundle");
  revalidatePath("/");
  redirect(`/admin/bundle/${bundleId}?tersimpan=1`);
}

export async function toggleBundleAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const bundle = await prisma.bundle.findUnique({ where: { id }, select: { isActive: true } });
  if (bundle) {
    await prisma.bundle.update({ where: { id }, data: { isActive: !bundle.isActive } });
  }
  revalidatePath("/admin/bundle");
  revalidatePath("/");
}

export async function deleteBundleAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  if (id) {
    try {
      await prisma.bundle.delete({ where: { id } });
    } catch {
      // pernah dipakai pesanan → nonaktifkan saja
      await prisma.bundle.update({ where: { id }, data: { isActive: false } }).catch(() => {});
      revalidatePath("/admin/bundle");
      revalidatePath("/");
      redirect("/admin/bundle?pesan=Bundle dinonaktifkan karena pernah dipakai pesanan");
    }
  }
  revalidatePath("/admin/bundle");
  revalidatePath("/");
  redirect("/admin/bundle?pesan=Bundle dihapus");
}

/** Profil toko (SiteSetting "profil") — identitas, kontak, alamat, jam operasional. */
export async function saveProfileAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const current = parseStoreProfile(
    (await prisma.siteSetting.findUnique({ where: { key: "profil" } }))?.value,
  );
  // Logo: file upload (database) menang atas URL; kosong = pertahankan logo sekarang.
  const previousLogoUrl = current.logoUrl;
  const rawLogoUrl = String(formData.get("logoUrl") ?? "").trim();
  let logoUrl = usableLogoUrl(rawLogoUrl) || current.logoUrl;
  const logoFile = formData.get("logoFile");
  if (logoFile instanceof File && logoFile.size > 0) {
    if (logoFile.size > 2 * 1024 * 1024 || !logoFile.type.startsWith("image/")) {
      redirect("/admin/toko?galat=logo");
    }
    try {
      logoUrl = await saveImageToDb(logoFile);
    } catch {
      redirect("/admin/toko?galat=upload");
    }
  }
  if (!logoUrl) logoUrl = "/logo.png";

  // Alamat asal toko — hanya field yang dikirim form (form lain tidak menyentuh alamat).
  const addr = (key: keyof typeof current.address, digits = false): string => {
    if (!formData.has(key)) return current.address[key];
    const value = String(formData.get(key) ?? "").trim();
    return digits ? value.replace(/\D/g, "") : value;
  };
  const address = {
    pic: addr("pic"),
    phone: addr("phone", true),
    line1: addr("line1"),
    district: addr("district"),
    city: addr("city"),
    province: addr("province"),
    postalCode: addr("postalCode"),
  };

  // Lokasi / Google Maps.
  const rawMapsUrl = formData.has("mapsUrl")
    ? String(formData.get("mapsUrl") ?? "").trim()
    : current.mapsUrl;
  const rawMapsEmbed = formData.has("mapsEmbedUrl")
    ? String(formData.get("mapsEmbedUrl") ?? "").trim()
    : current.mapsEmbedUrl;
  let mapsUrl = rawMapsUrl && !/<iframe/i.test(rawMapsUrl) ? normalizeMapsLink(rawMapsUrl) : "";
  let mapsEmbedUrl = normalizeMapsEmbed(rawMapsEmbed);
  if (!mapsEmbedUrl && rawMapsUrl && (/<iframe/i.test(rawMapsUrl) || /\/maps\/embed/i.test(rawMapsUrl))) {
    mapsEmbedUrl = normalizeMapsEmbed(rawMapsUrl);
  }
  if (rawMapsUrl && !mapsUrl && !mapsEmbedUrl) redirect("/admin/toko?galat=maps");
  if (rawMapsEmbed && !mapsEmbedUrl) redirect("/admin/toko?galat=embed");
  if (mapsUrl && /\/maps\/embed/i.test(mapsUrl)) mapsUrl = "";

  const profile = {
    ...current,
    name: String(formData.get("name") ?? "").trim() || current.name,
    tagline: String(formData.get("tagline") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    logoUrl,
    whatsapp: String(formData.get("whatsapp") ?? "").replace(/\D/g, ""),
    instagram: String(formData.get("instagram") ?? "").trim().replace(/^@/, ""),
    hours: String(formData.get("hours") ?? "").trim(),
    bankName: String(formData.get("bankName") ?? "").trim() || current.bankName,
    bankAccount: String(formData.get("bankAccount") ?? "").replace(/\D/g, ""),
    address,
    mapsUrl,
    mapsEmbedUrl,
  };
  await prisma.siteSetting.upsert({
    where: { key: "profil" },
    create: { key: "profil", value: profile as unknown as Prisma.InputJsonValue },
    update: { value: profile as unknown as Prisma.InputJsonValue },
  });
  if (previousLogoUrl && previousLogoUrl !== logoUrl) {
    await deleteMediaIfUnused([previousLogoUrl]);
  }
  revalidatePath("/admin/toko");
  revalidatePath("/");
  revalidatePath("/admin/pengiriman");
  redirect("/admin/toko?pesan=Profil toko tersimpan");
}

/** Tampilan beranda (SiteSetting "beranda") — hero, section, flash sale, list konten. */
export async function saveHomeContentAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const current = parseHomeContent(
    (await prisma.siteSetting.findUnique({ where: { key: "beranda" } }))?.value,
  );

  // Field JSON dari komponen client (hidden input) — fallback ke nilai tersimpan.
  const json = (name: string, fallback: unknown): unknown => {
    const raw = formData.get(name);
    if (typeof raw !== "string" || !raw.trim()) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  };

  const flashMaxRaw = String(formData.get("flashMax") ?? "").trim();
  const flashMax = flashMaxRaw ? Number(flashMaxRaw) : Number.NaN;
  const content = {
    ...current,
    heroBadge: String(formData.get("heroBadge") ?? "").trim() || current.heroBadge,
    heroTitle: String(formData.get("heroTitle") ?? "").trim() || current.heroTitle,
    heroHighlight: String(formData.get("heroHighlight") ?? "").trim() || current.heroHighlight,
    heroSubtitle: String(formData.get("heroSubtitle") ?? "").trim() || current.heroSubtitle,
    trustPoints: parseStringList(json("trustPoints", current.trustPoints), current.trustPoints),
    sections: parseSections(json("sections", current.sections)),
    trustStrip: parseObjectList(json("trustStrip", current.trustStrip), current.trustStrip, [
      "icon",
      "title",
      "desc",
    ]),
    steps: parseObjectList(json("steps", current.steps), current.steps, ["title", "desc"]),
    testimonials: parseObjectList(
      json("testimonials", current.testimonials),
      current.testimonials,
      ["quote", "name", "role"],
    ),
    flashSale: {
      mode: formData.get("flashMode") === "manual" ? "manual" : "auto",
      productIds: formData
        .getAll("flashProducts")
        .map((v) => String(v).trim())
        .filter(Boolean),
      maxItems:
        Number.isFinite(flashMax) && flashMax > 0
          ? Math.min(24, Math.round(flashMax))
          : current.flashSale.maxItems,
      badge: String(formData.get("flashBadge") ?? "").trim() || current.flashSale.badge,
      endsAt: String(formData.get("flashEndsAt") ?? "").trim() || null,
    },
  };
  await prisma.siteSetting.upsert({
    where: { key: "beranda" },
    create: { key: "beranda", value: content as unknown as Prisma.InputJsonValue },
    update: { value: content as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/admin/beranda");
  revalidatePath("/");
  redirect("/admin/beranda?pesan=Tampilan beranda tersimpan");
}

/** Tampilan situs (SiteSetting "tampilan") — nav header/bottom nav & footer. */
export async function saveSiteDisplayAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const current = parseSiteDisplay(
    (await prisma.siteSetting.findUnique({ where: { key: "tampilan" } }))?.value,
  );

  const json = (name: string, fallback: unknown): unknown => {
    const raw = formData.get(name);
    if (typeof raw !== "string" || !raw.trim()) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  };

  const content = {
    navLinks: parseNavLinks(json("navLinks", current.navLinks), current.navLinks),
    bottomNav: parseBottomNav(json("bottomNav", current.bottomNav), current.bottomNav),
    footerLayanan: parseNavLinks(json("footerLayanan", current.footerLayanan), current.footerLayanan),
    footerTentang: parseNavLinks(
      json("footerTentang", current.footerTentang),
      current.footerTentang,
      8,
      true,
    ),
    footerPayments: parseStringList(
      json("footerPayments", current.footerPayments),
      current.footerPayments,
      12,
    ),
    copyright: String(formData.get("copyright") ?? "").trim() || current.copyright,
  };
  await prisma.siteSetting.upsert({
    where: { key: "tampilan" },
    create: { key: "tampilan", value: content as unknown as Prisma.InputJsonValue },
    update: { value: content as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/admin/tampilan");
  revalidatePath("/");
  redirect("/admin/tampilan?pesan=Tampilan situs tersimpan");
}

// ─── Pengiriman (layanan kurir manual + alamat asal toko) ───────────────────

export async function saveShippingMethodAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const courier = String(formData.get("courier") ?? "").trim();
  let code = String(formData.get("code") ?? "").trim().toLowerCase().replace(/\s+/g, "-");
  if (!name || !courier) redirect("/admin/pengiriman?galat=data");
  if (!code) code = slugify(`${courier}-${name}`) || `kurir-${Date.now().toString(36)}`;

  const flatCost = Math.max(0, numOrNull(formData.get("flatCost")) ?? 0);
  const etaMin = numOrNull(formData.get("etaMinDays"));
  const etaMax = numOrNull(formData.get("etaMaxDays"));
  const data = {
    code,
    name,
    courier,
    service: String(formData.get("service") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    flatCost,
    etaMinDays: etaMin !== null && etaMin >= 0 ? Math.floor(etaMin) : null,
    etaMaxDays: etaMax !== null && etaMax >= 0 ? Math.floor(etaMax) : null,
    sortOrder: Math.max(0, Math.round(numOrNull(formData.get("sortOrder")) ?? 0)),
    isActive: formData.get("isActive") === "on",
  };

  try {
    if (id) {
      const existing = await prisma.shippingMethod.findUnique({ where: { id }, select: { code: true } });
      // kode unik — kalau bentrok dengan layanan lain, biarkan kode lama
      if (existing && existing.code !== code) {
        const taken = await prisma.shippingMethod.findUnique({
          where: { code },
          select: { id: true },
        });
        if (taken && taken.id !== id) data.code = existing.code;
      }
      await prisma.shippingMethod.update({ where: { id }, data });
    } else {
      const taken = await prisma.shippingMethod.findUnique({ where: { code }, select: { id: true } });
      if (taken) {
        data.code = `${code}-${Date.now().toString(36).slice(-4)}`;
      }
      await prisma.shippingMethod.create({ data });
    }
  } catch {
    redirect("/admin/pengiriman?galat=simpan");
  }

  revalidatePath("/admin/pengiriman");
  revalidatePath("/checkout");
  redirect("/admin/pengiriman?pesan=Layanan pengiriman tersimpan");
}

export async function toggleShippingMethodAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const method = await prisma.shippingMethod.findUnique({ where: { id }, select: { isActive: true } });
  if (method) {
    await prisma.shippingMethod.update({ where: { id }, data: { isActive: !method.isActive } });
  }
  revalidatePath("/admin/pengiriman");
  revalidatePath("/checkout");
}

export async function deleteShippingMethodAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  if (id) {
    try {
      await prisma.shippingMethod.delete({ where: { id } });
      revalidatePath("/admin/pengiriman");
      revalidatePath("/checkout");
      redirect("/admin/pengiriman?pesan=Layanan pengiriman dihapus");
    } catch {
      // sudah dipakai pesanan — nonaktifkan saja
      await prisma.shippingMethod.update({ where: { id }, data: { isActive: false } }).catch(() => {});
      revalidatePath("/admin/pengiriman");
      revalidatePath("/checkout");
      redirect("/admin/pengiriman?pesan=Layanan dinonaktifkan karena pernah dipakai pesanan");
    }
  }
  redirect("/admin/pengiriman");
}

/** Alamat asal toko (pengirim paket) — disimpan di SiteSetting "profil".address. */
export async function saveStoreOriginAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const current = parseStoreProfile(
    (await prisma.siteSetting.findUnique({ where: { key: "profil" } }))?.value,
  );
  const address = {
    pic: String(formData.get("pic") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").replace(/\D/g, ""),
    line1: String(formData.get("line1") ?? "").trim(),
    district: String(formData.get("district") ?? "").trim(),
    city: String(formData.get("city") ?? "").trim(),
    province: String(formData.get("province") ?? "").trim(),
    postalCode: String(formData.get("postalCode") ?? "").trim(),
  };
  await prisma.siteSetting.upsert({
    where: { key: "profil" },
    create: {
      key: "profil",
      value: { ...current, address } as unknown as Prisma.InputJsonValue,
    },
    update: { value: { ...current, address } as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/admin/pengiriman");
  revalidatePath("/admin/toko");
  redirect("/admin/pengiriman?pesan=Alamat asal toko tersimpan");
}

/** Aturan ongkir: gratis ongkir minimal belanja + catatan pengiriman (kunci "toko"). */
export async function saveShippingRulesAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const current = parseStoreSettings(
    (await prisma.siteSetting.findUnique({ where: { key: "toko" } }))?.value,
  );
  const rawFree = String(formData.get("freeShippingMin") ?? "").trim();
  const freeShippingMin = rawFree === "" ? null : numOrNull(rawFree);

  const settings = {
    ...current,
    shipping: {
      freeShippingMin: freeShippingMin !== null && freeShippingMin > 0 ? freeShippingMin : null,
      note: String(formData.get("shippingNote") ?? "").trim(),
    },
  };

  await prisma.siteSetting.upsert({
    where: { key: "toko" },
    create: { key: "toko", value: settings as unknown as Prisma.InputJsonValue },
    update: { value: settings as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/admin/pengiriman");
  revalidatePath("/admin/pengaturan");
  revalidatePath("/checkout");
  revalidatePath("/");
  redirect("/admin/pengiriman?pesan=Aturan ongkir tersimpan");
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
type OrderStatusName = (typeof ORDER_STATUSES)[number];

export async function saveOrderAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!ORDER_STATUSES.includes(status as OrderStatusName)) return;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) redirect("/admin/pesanan");

  const next = status as OrderStatusName;
  await prisma.order.update({
    where: { id },
    data: {
      status: next,
      courierCode: String(formData.get("courierCode") ?? "").trim() || null,
      courierService: String(formData.get("courierService") ?? "").trim() || null,
      trackingNumber: String(formData.get("trackingNumber") ?? "").trim() || null,
      designConfirmedAt:
        next === "IN_PRODUCTION" ? order.designConfirmedAt ?? new Date() : order.designConfirmedAt,
      shippedAt: next === "SHIPPED" ? order.shippedAt ?? new Date() : order.shippedAt,
      deliveredAt: next === "DELIVERED" ? order.deliveredAt ?? new Date() : order.deliveredAt,
      claimDeadlineAt:
        next === "DELIVERED"
          ? order.claimDeadlineAt ?? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
          : order.claimDeadlineAt,
      completedAt: next === "COMPLETED" ? order.completedAt ?? new Date() : order.completedAt,
      cancelledAt: next === "CANCELLED" ? order.cancelledAt ?? new Date() : order.cancelledAt,
    },
  });

  if (next === "SHIPPED" && !order.shippedAt) {
    await prisma.shipmentEvent.create({
      data: {
        orderId: id,
        status: "SHIPPED",
        description: `Dikirim${
          String(formData.get("courierCode") ?? "").trim()
            ? ` via ${String(formData.get("courierCode")).trim().toUpperCase()}`
            : ""
        }${String(formData.get("trackingNumber") ?? "").trim() ? ` — resi ${String(formData.get("trackingNumber")).trim()}` : ""}`,
        occurredAt: new Date(),
      },
    });
  }

  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${id}`);
  revalidatePath("/pesanan");
}

/** Konfirmasi pembayaran manual (transfer bank 0% fee): tandai Payment PAID + majukan pesanan. */
export async function markPaidAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: { select: { isPreOrder: true } }, payments: true },
  });
  if (!order) redirect("/admin/pesanan");

  const manual = order.payments.find((p) => p.method === "transfer_manual");
  const now = new Date();
  if (manual) {
    await prisma.payment.update({
      where: { id: manual.id },
      data: { status: "PAID", paidAt: now, amount: order.grandTotal },
    });
  } else {
    await prisma.payment.create({
      data: {
        orderId: id,
        method: "transfer_manual",
        amount: order.grandTotal,
        status: "PAID",
        paidAt: now,
      },
    });
  }

  if (order.status === "PENDING_PAYMENT") {
    const needsDesign = order.items.some((i) => i.isPreOrder);
    await prisma.order.update({
      where: { id },
      data: {
        status: needsDesign ? "AWAITING_DESIGN" : "IN_PRODUCTION",
        designConfirmedAt: needsDesign ? order.designConfirmedAt ?? now : now,
      },
    });
  }

  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${id}`);
  revalidatePath("/pesanan");
  redirect(`/admin/pesanan/${id}?pesan=Pembayaran+transfer+dicatat+PAID`);
}

/** Tambah catatan internal untuk sebuah pesanan (tidak tampil ke pembeli). */
export async function addOrderNoteAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!id || !body) redirect(`/admin/pesanan/${id}`);
  await prisma.orderNote.create({ data: { orderId: id, body } });
  revalidatePath(`/admin/pesanan/${id}`);
}

/** Hapus catatan internal. */
export async function deleteOrderNoteAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const noteId = String(formData.get("noteId") ?? "");
  if (noteId) {
    await prisma.orderNote.delete({ where: { id: noteId } }).catch(() => {});
  }
  revalidatePath(`/admin/pesanan/${id}`);
}

/** Tangani klaim/komplain: set status + catatan resolusi. */
export async function resolveComplaintAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const complaintId = String(formData.get("complaintId") ?? "");
  const status = String(formData.get("status") ?? "");
  const allowed = ["OPEN", "INFO_REQUESTED", "APPROVED", "REJECTED", "RESOLVED"] as const;
  if (!complaintId || !allowed.includes(status as (typeof allowed)[number])) {
    redirect("/admin/klaim");
  }
  const note = String(formData.get("resolutionNote") ?? "").trim() || null;

  const complaint = await prisma.complaint.findUnique({ where: { id: complaintId } });
  if (!complaint) redirect("/admin/klaim");

  await prisma.complaint.update({
    where: { id: complaintId },
    data: {
      status: status as (typeof allowed)[number],
      resolutionNote: note,
      decidedAt: status === "RESOLVED" || status === "APPROVED" ? new Date() : complaint.decidedAt,
    },
  });

  revalidatePath("/admin/klaim");
  revalidatePath(`/admin/pesanan/${complaint.orderId}`);
  redirect(status === "OPEN" || status === "INFO_REQUESTED" ? "/admin/klaim" : "/admin/klaim?pesan=Diproses");
}

// ─── Ulasan ─────────────────────────────────────────────────────────────────

/** Catat/ubah ulasan pelanggan untuk sebuah pesanan (1 ulasan per pesanan). */
export async function saveReviewAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const orderId = String(formData.get("orderId") ?? "");
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, customerId: true, items: { select: { productId: true } } },
  });
  if (!order) redirect("/admin/pesanan");
  const rating = Math.min(5, Math.max(1, Math.round(numOrNull(formData.get("rating")) ?? 5)));
  const body = String(formData.get("body") ?? "").trim() || null;
  const productId =
    String(formData.get("productId") ?? "").trim() || order.items[0]?.productId || null;

  const existing = await prisma.review.findUnique({ where: { orderId } });
  if (existing) {
    await prisma.review.update({
      where: { id: existing.id },
      data: { rating, body, productId: productId || existing.productId },
    });
  } else {
    await prisma.review.create({
      data: { orderId, customerId: order.customerId, productId, rating, body },
    });
  }
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath("/admin/ulasan");
  revalidatePath("/");
  redirect(`/admin/pesanan/${orderId}?pesan=Ulasan tersimpan`);
}

export async function deleteReviewAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const orderId = String(formData.get("orderId") ?? "");
  await prisma.review.delete({ where: { id } }).catch(() => undefined);
  revalidatePath("/admin/ulasan");
  if (orderId) revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath("/");
}

// ─── Voucher ────────────────────────────────────────────────────────────────

export async function createVoucherAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!code) redirect("/admin/voucher?galat=kode");
  const type = String(formData.get("type") ?? "PERCENT") === "FIXED" ? "FIXED" : "PERCENT";
  const value = numOrNull(formData.get("value"));
  if (value === null || value <= 0) redirect("/admin/voucher?galat=nilai");

  const endsAtRaw = String(formData.get("endsAt") ?? "").trim();
  const endsAt = endsAtRaw ? new Date(endsAtRaw) : null;
  const startsAtRaw = String(formData.get("startsAt") ?? "").trim();
  const startsAt = startsAtRaw ? new Date(startsAtRaw) : null;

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
        startsAt: startsAt && !Number.isNaN(startsAt.getTime()) ? startsAt : null,
        endsAt: endsAt && !Number.isNaN(endsAt.getTime()) ? endsAt : null,
        isActive: true,
      },
    });
  } catch {
    // kode duplikat — sudah ada
    redirect("/admin/voucher?galat=duplikat");
  }
  revalidatePath("/admin/voucher");
  revalidatePath("/");
  redirect("/admin/voucher?pesan=Voucher dibuat");
}

export async function updateVoucherAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/voucher");
  const value = numOrNull(formData.get("value"));
  if (value === null || value <= 0) redirect("/admin/voucher?galat=nilai");

  const endsAtRaw = String(formData.get("endsAt") ?? "").trim();
  const endsAt = endsAtRaw ? new Date(endsAtRaw) : null;
  const startsAtRaw = String(formData.get("startsAt") ?? "").trim();
  const startsAt = startsAtRaw ? new Date(startsAtRaw) : null;

  try {
    await prisma.voucher.update({
      where: { id },
      data: {
        type: String(formData.get("type") ?? "PERCENT") === "FIXED" ? "FIXED" : "PERCENT",
        value,
        minPurchase: numOrNull(formData.get("minPurchase")),
        maxDiscount: numOrNull(formData.get("maxDiscount")),
        usageLimit: numOrNull(formData.get("usageLimit")),
        startsAt: startsAt && !Number.isNaN(startsAt.getTime()) ? startsAt : null,
        endsAt: endsAt && !Number.isNaN(endsAt.getTime()) ? endsAt : null,
        boundPhone: String(formData.get("boundPhone") ?? "").replace(/\D/g, "") || null,
      },
    });
  } catch {
    redirect("/admin/voucher?galat=simpan");
  }
  revalidatePath("/admin/voucher");
  revalidatePath("/");
  redirect("/admin/voucher?pesan=Voucher diperbarui");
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

  const current = parseStoreSettings(
    (await prisma.siteSetting.findUnique({ where: { key: "toko" } }))?.value,
  );

  const rawFree = String(formData.get("freeShippingMin") ?? "").trim();
  const freeShippingMin = rawFree === "" ? null : numOrNull(rawFree);

  const settings = {
    ...current,
    handlingFee: Math.max(0, numOrNull(formData.get("handlingFee")) ?? DEFAULT_SETTINGS.handlingFee),
    loyalty: {
      enabled: formData.get("loyaltyEnabled") === "on",
      everyNthOrder: Math.max(2, Math.round(numOrNull(formData.get("everyNthOrder")) ?? 5)),
      discountType: String(formData.get("loyaltyType") ?? "") === "FIXED" ? "FIXED" : "PERCENT",
      discountValue: Math.max(1, numOrNull(formData.get("loyaltyValue")) ?? 5),
      maxDiscount: numOrNull(formData.get("loyaltyMaxDiscount")),
      minPurchase: numOrNull(formData.get("loyaltyMinPurchase")),
      validDays: Math.max(1, Math.round(numOrNull(formData.get("loyaltyValidDays")) ?? 45)),
    },
    shipping: {
      freeShippingMin: freeShippingMin !== null && freeShippingMin > 0 ? freeShippingMin : null,
      note: String(formData.get("shippingNote") ?? "").trim(),
    },
    payment: {
      expiryHours: Math.max(1, Math.round(numOrNull(formData.get("expiryHours")) ?? 24)),
    },
  };

  await prisma.siteSetting.upsert({
    where: { key: "toko" },
    create: { key: "toko", value: settings as unknown as Prisma.InputJsonValue },
    update: { value: settings as unknown as Prisma.InputJsonValue },
  });

  revalidatePath("/admin/pengaturan");
  revalidatePath("/admin/pengiriman");
  revalidatePath("/");
  redirect("/admin/pengaturan?tersimpan=1");
}
