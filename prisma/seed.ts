/**
 * Seed data demo — jalankan: npx prisma db seed (atau npx tsx prisma/seed.ts)
 * Mengisi: kategori, produk contoh + varian + tier harga, bundling, voucher,
 * dan satu pesanan demo supaya panel admin/pesanan tidak kosong.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function seedTier(productId: string, minQty: number, pricePerUnit: number, variantId?: string) {
  const found = await prisma.priceTier.findFirst({
    where: { productId, variantId: variantId ?? null, minQty },
  });
  if (found) {
    await prisma.priceTier.update({ where: { id: found.id }, data: { pricePerUnit } });
  } else {
    await prisma.priceTier.create({ data: { productId, variantId: variantId ?? null, minQty, pricePerUnit } });
  }
}

async function main() {
  // ─── Kategori ──────────────────────────────────────────────
  const cupSablon = await prisma.category.upsert({
    where: { slug: "cup-sablon" },
    create: { name: "Cup Sablon", slug: "cup-sablon" },
    update: {},
  });
  const packaging = await prisma.category.upsert({
    where: { slug: "packaging" },
    create: { name: "Packaging", slug: "packaging" },
    update: {},
  });

  // ─── Produk: Cup 240ml ─────────────────────────────────────
  const cup240 = await prisma.product.upsert({
    where: { sku: "CUP-240" },
    create: {
      sku: "CUP-240",
      externalRef: "ERP-1001",
      name: "Cup Plastik Sablon Custom 240ml",
      slug: "cup-plastik-sablon-custom-240ml",
      description:
        "Cup plastik food grade dengan sablon logo custom. Cocok untuk acara wedding, kantor, dan UMKM. Desain disepakati via WhatsApp setelah pesanan masuk.",
      categoryId: cupSablon.id,
      basePrice: 1500,
      unitLabel: "pcs",
      isPreOrder: true,
      leadTimeDays: 5,
      stock: 800,
    },
    update: {},
  });

  const putih = await prisma.productVariant.upsert({
    where: { sku: "CUP-240-PUTIH" },
    create: { sku: "CUP-240-PUTIH", productId: cup240.id, name: "240ml Putih", stock: 500 },
    update: {},
  });
  await prisma.productVariant.upsert({
    where: { sku: "CUP-240-HITAM" },
    create: { sku: "CUP-240-HITAM", productId: cup240.id, name: "240ml Hitam", stock: 300 },
    update: {},
  });

  await seedTier(cup240.id, 12, 1400);
  await seedTier(cup240.id, 24, 1250);
  await seedTier(cup240.id, 50, 1100);
  await seedTier(cup240.id, 100, 950);

  // ─── Produk: Paper Box ─────────────────────────────────────
  const box = await prisma.product.upsert({
    where: { sku: "PKG-BOX" },
    create: {
      sku: "PKG-BOX",
      externalRef: "ERP-2001",
      name: "Paper Box Packaging Custom",
      slug: "paper-box-packaging-custom",
      description: "Kotak packaging paper dengan cetak logo satu/dua warna. Minimum order 12 pcs.",
      categoryId: packaging.id,
      basePrice: 3500,
      unitLabel: "pcs",
      isPreOrder: true,
      leadTimeDays: 7,
      stock: 200,
    },
    update: {},
  });
  await seedTier(box.id, 12, 3200);
  await seedTier(box.id, 50, 2900);

  // ─── Bundling ──────────────────────────────────────────────
  const bundle = await prisma.bundle.upsert({
    where: { slug: "paket-event-100" },
    create: {
      name: "Paket Event: 100 Cup + 20 Box",
      slug: "paket-event-100",
      description: "Paket hemat untuk acara 100 porsi — cup sablon 240ml putih + paper box custom.",
      price: 145000,
    },
    update: {},
  });
  await prisma.bundleItem.deleteMany({ where: { bundleId: bundle.id } });
  await prisma.bundleItem.create({ data: { bundleId: bundle.id, productId: cup240.id, variantId: putih.id, qty: 100 } });
  await prisma.bundleItem.create({ data: { bundleId: bundle.id, productId: box.id, qty: 20 } });

  // ─── Layanan pengiriman (tarif flat manual) ─────────────────
  const SHIPPING = [
    { code: "jne-reg", name: "JNE REG", courier: "JNE", service: "REG", flatCost: 18000, etaMinDays: 2, etaMaxDays: 4, sortOrder: 1 },
    { code: "jnt-ez", name: "J&T Express EZ", courier: "J&T", service: "EZ", flatCost: 17000, etaMinDays: 2, etaMaxDays: 4, sortOrder: 2 },
    { code: "sicepat-best", name: "SiCepat BEST", courier: "SiCepat", service: "BEST", flatCost: 16000, etaMinDays: 2, etaMaxDays: 4, sortOrder: 3 },
    { code: "anteraja-reg", name: "Anteraja REG", courier: "Anteraja", service: "REG", flatCost: 16000, etaMinDays: 2, etaMaxDays: 5, sortOrder: 4 },
    { code: "go-send", name: "GoSend Instant", courier: "GoSend", service: "Instant", flatCost: 25000, etaMinDays: 0, etaMaxDays: 1, sortOrder: 5, description: "Khusus Jabodetabek — kurir langsung antar hari yang sama." },
    { code: "ambil-sendiri", name: "Ambil Sendiri", courier: "Ambil Sendiri", service: "Pickup", flatCost: 0, etaMinDays: 0, etaMaxDays: 1, sortOrder: 6, description: "Ambil di alamat toko (gratis ongkir)." },
  ];
  for (const s of SHIPPING) {
    await prisma.shippingMethod.upsert({
      where: { code: s.code },
      create: s,
      update: {
        name: s.name,
        courier: s.courier,
        service: s.service,
        flatCost: s.flatCost,
        etaMinDays: s.etaMinDays,
        etaMaxDays: s.etaMaxDays,
        sortOrder: s.sortOrder,
        ...(s.description ? { description: s.description } : {}),
      },
    });
  }

  // ─── Voucher ───────────────────────────────────────────────
  await prisma.voucher.upsert({
    where: { code: "SABLON10" },
    create: { code: "SABLON10", type: "PERCENT", value: 10, minPurchase: 100000, maxDiscount: 25000 },
    update: {},
  });

  // ─── Pesanan demo ──────────────────────────────────────────
  const customer = await prisma.customer.upsert({
    where: { phone: "6281234567890" },
    create: { name: "Demo Pembeli", phone: "6281234567890" },
    update: {},
  });

  const existingOrder = await prisma.order.findUnique({ where: { number: "DSC-DEMO-0001" } });
  if (!existingOrder) {
    const now = new Date();
    await prisma.order.create({
      data: {
        number: "DSC-DEMO-0001",
        customerId: customer.id,
        status: "PENDING_PAYMENT",
        subtotal: 30000,
        shippingCost: 15000,
        handlingFee: 2000,
        grandTotal: 47000,
        recipientName: "Demo Pembeli",
        recipientPhone: "6281234567890",
        addressLine: "Jl. Contoh No. 123, dekat masjid",
        district: "Kemang",
        city: "Jakarta Selatan",
        province: "DKI Jakarta",
        postalCode: "12720",
        paymentExpiredAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        buyerNote: "Logo dikirim via WA ya, kak.",
        items: {
          create: [
            {
              productId: cup240.id,
              variantId: putih.id,
              productName: "Cup Plastik Sablon Custom 240ml",
              variantName: "240ml Putih",
              sku: "CUP-240-PUTIH",
              qty: 24,
              unitPrice: 1250,
              tierMinQty: 24,
              lineTotal: 30000,
              isPreOrder: true,
              leadTimeDays: 5,
            },
          ],
        },
        payments: {
          create: [{ method: "virtual_account", amount: 47000, status: "PENDING" }],
        },
      },
    });
  }

  console.log(
    "Seed selesai ✔  (kategori, 2 produk + varian/tier, 1 bundling, 6 layanan pengiriman, voucher, 1 pesanan demo)",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
