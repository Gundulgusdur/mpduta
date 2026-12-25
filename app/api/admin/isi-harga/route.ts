import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin/auth";
import { applyHargaRules } from "@/lib/harga";
import { ensureShippingMethods } from "@/lib/shipping-defaults";

/**
 * GET /api/admin/isi-harga — isi harga & stok contoh untuk produk ERP yang
 * masih tanpa harga + layanan kurir default bila tabel kosong.
 * Sekali klik dari panel produksi / setelah impor katalog. Butuh sesi admin.
 */
export async function GET() {
  if (!(await isAdmin())) {
    return new NextResponse("Tidak diizinkan — login admin diperlukan", { status: 401 });
  }
  const result = await applyHargaRules(prisma);
  const couriers = await ensureShippingMethods(prisma);
  return NextResponse.json({
    ok: true,
    ...result,
    couriersCreated: couriers,
    message:
      [
        result.updated > 0
          ? `${result.updated} produk diberi harga & stok contoh, lalu diaktifkan.`
          : "Semua produk sudah berharga.",
        couriers > 0 ? `${couriers} layanan kurir default dibuat.` : "Layanan kurir sudah ada.",
      ].join(" "),
  });
}
