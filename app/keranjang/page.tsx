import type { Metadata } from "next";
import { CartClient } from "@/components/cart/cart-client";

export const metadata: Metadata = {
  title: "Keranjang",
};

export default function KeranjangPage() {
  return <CartClient />;
}
