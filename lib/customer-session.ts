import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

/**
 * Sesi pelanggan tanpa login: cookie `dsc_customer` berisi id Customer.
 * Identitas pembeli = nomor WhatsApp (Customer.phone unik), jadi sesi cukup
 * menempel di perangkat/browser yang sama.
 */
export const CUSTOMER_COOKIE = "dsc_customer";

const MAX_AGE = 60 * 60 * 24 * 30; // 30 hari

export interface CustomerSession {
  id: string;
  name: string;
  phone: string;
}

export async function getCustomerSession(): Promise<CustomerSession | null> {
  try {
    const store = await cookies();
    const raw = store.get(CUSTOMER_COOKIE)?.value;
    if (!raw) return null;
    const customer = await prisma.customer.findUnique({
      where: { id: raw },
      select: { id: true, name: true, phone: true },
    });
    return customer;
  } catch {
    return null;
  }
}

export async function setCustomerSession(customerId: string): Promise<void> {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, customerId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearCustomerSession(): Promise<void> {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}
