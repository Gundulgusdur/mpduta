import type { Metadata } from "next";
import { CartClient } from "@/components/cart/cart-client";

// Layout storefront membaca profil toko (DB) — route ini ikut blocking.
export const instant = false;

export const metadata: Metadata = {
  title: "Keranjang",
};

export default function KeranjangPage() {
  return <CartClient />;
}
