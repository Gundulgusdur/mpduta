import type { PrismaClient } from "@prisma/client";

/** Daftar kurir default (tarif flat manual) — sama dengan prisma/seed.ts. */
interface ShippingDefault {
  code: string;
  name: string;
  courier: string;
  service: string;
  flatCost: number;
  etaMinDays: number;
  etaMaxDays: number;
  sortOrder: number;
  description?: string;
}

export const SHIPPING_DEFAULTS: readonly ShippingDefault[] = [
  { code: "jne-reg", name: "JNE REG", courier: "JNE", service: "REG", flatCost: 18000, etaMinDays: 2, etaMaxDays: 4, sortOrder: 1 },
  { code: "jnt-ez", name: "J&T Express EZ", courier: "J&T", service: "EZ", flatCost: 17000, etaMinDays: 2, etaMaxDays: 4, sortOrder: 2 },
  { code: "sicepat-best", name: "SiCepat BEST", courier: "SiCepat", service: "BEST", flatCost: 16000, etaMinDays: 2, etaMaxDays: 4, sortOrder: 3 },
  { code: "anteraja-reg", name: "Anteraja REG", courier: "Anteraja", service: "REG", flatCost: 16000, etaMinDays: 2, etaMaxDays: 5, sortOrder: 4 },
  { code: "go-send", name: "GoSend Instant", courier: "GoSend", service: "Instant", flatCost: 25000, etaMinDays: 0, etaMaxDays: 1, sortOrder: 5, description: "Khusus Jabodetabek — kurir langsung antar hari yang sama." },
  { code: "ambil-sendiri", name: "Ambil Sendiri", courier: "Ambil Sendiri", service: "Pickup", flatCost: 0, etaMinDays: 0, etaMaxDays: 1, sortOrder: 6, description: "Ambil di alamat toko (gratis ongkir)." },
];

/** Isi layanan pengiriman default bila tabel masih kosong (idempotent). */
export async function ensureShippingMethods(prisma: PrismaClient): Promise<number> {
  const count = await prisma.shippingMethod.count();
  if (count > 0) return 0;
  for (const s of SHIPPING_DEFAULTS) {
    await prisma.shippingMethod.create({ data: { ...s } });
  }
  return SHIPPING_DEFAULTS.length;
}
