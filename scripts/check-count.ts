/** Cek cepat isi database aktif (pemakaian: npx tsx scripts/check-count.ts). */
import { prisma } from "@/lib/prisma";

async function main() {
  const [products, active, inactive, categories, vouchers, orders] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.count({ where: { isActive: false } }),
    prisma.category.count(),
    prisma.voucher.count(),
    prisma.order.count(),
  ]);
  console.log(
    JSON.stringify(
      { products, active, inactive, categories, vouchers, orders },
      null,
      2,
    ),
  );
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
