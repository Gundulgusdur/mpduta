"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/format";
import { clearCustomerSession, setCustomerSession } from "@/lib/customer-session";

/**
 * Masuk ke sesi pelanggan: cari Customer dari nomor WhatsApp lalu set cookie.
 * `next` opsional — setelah masuk kembali ke halaman asal (mis. lacak pesanan).
 */
export async function customerLoginAction(formData: FormData): Promise<void> {
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!phone) redirect("/pesanan?galat=nomor");
  const customer = await prisma.customer.findUnique({
    where: { phone },
    select: { id: true },
  });
  if (!customer) redirect("/pesanan?galat=belum-ada");
  await setCustomerSession(customer.id);
  revalidatePath("/pesanan");
  revalidatePath("/pesanan/sukses");
  const next = String(formData.get("next") ?? "").trim();
  redirect(next.startsWith("/") ? next : "/pesanan");
}

/** Ganti / hapus sesi pelanggan di perangkat ini. */
export async function clearCustomerAction(): Promise<void> {
  await clearCustomerSession();
  revalidatePath("/pesanan");
  revalidatePath("/pesanan/sukses");
  redirect("/pesanan");
}
