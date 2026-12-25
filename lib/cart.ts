"use client";

import { useMemo, useSyncExternalStore } from "react";

export interface CartTier {
  minQty: number;
  pricePerUnit: number;
}

export interface CartItem {
  slug: string;
  name: string;
  image: string | null;
  variantId: string | null;
  variantName: string | null;
  unitLabel: string;
  /** Harga untuk qty di bawah tier pertama (sudah termasuk priceOverride varian). */
  unitPrice: number;
  /** Tier harga grosir untuk varian terpilih (atau level produk bila tanpa varian). */
  tiers: CartTier[];
  qty: number;
}

/** Keranjang disimpan di localStorage (belum ada tabel Cart di DB — sinkron saat checkout sprint berikut). */
const STORAGE_KEY = "toko_brand_cart_v1";
const CART_EVENT = "toko-brand:cart";

function subscribe(cb: () => void) {
  window.addEventListener(CART_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CART_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function getRaw(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

const SERVER_RAW = "[]";

function getServerRaw(): string {
  return SERVER_RAW;
}

function isCartItem(x: unknown): x is CartItem {
  if (typeof x !== "object" || x === null) return false;
  const v = x as Record<string, unknown>;
  return (
    typeof v.slug === "string" &&
    typeof v.name === "string" &&
    typeof v.qty === "number" &&
    v.qty > 0 &&
    Array.isArray(v.tiers)
  );
}

export function parseCart(raw: string): CartItem[] {
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isCartItem) : [];
  } catch {
    return [];
  }
}

/** Snapshot mentah keranjang untuk useSyncExternalStore (stabil berupa string). */
export function useCartRaw(): string {
  return useSyncExternalStore(subscribe, getRaw, getServerRaw);
}

export function useCartItems(): CartItem[] {
  const raw = useCartRaw();
  return useMemo(() => parseCart(raw), [raw]);
}

export function getCart(): CartItem[] {
  return parseCart(getRaw());
}

function persist(items: CartItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // localStorage penuh / diblokir — abaikan diam-diam
  }
  window.dispatchEvent(new Event(CART_EVENT));
}

export function addToCart(item: Omit<CartItem, "qty">, qty = 1) {
  const items = getCart();
  const found = items.find((i) => i.slug === item.slug && i.variantId === item.variantId);
  if (found) {
    found.qty += qty;
    Object.assign(found, item);
  } else {
    items.push({ ...item, qty });
  }
  persist(items);
}

export function updateCartQty(slug: string, variantId: string | null, qty: number) {
  const next = Math.max(1, Math.floor(qty) || 1);
  persist(
    getCart().map((i) =>
      i.slug === slug && i.variantId === variantId ? { ...i, qty: next } : i,
    ),
  );
}

export function removeFromCart(slug: string, variantId: string | null) {
  persist(getCart().filter((i) => !(i.slug === slug && i.variantId === variantId)));
}

export function clearCart() {
  persist([]);
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.qty, 0);
}

/** Harga satuan berlaku untuk qty tertentu berdasarkan tier grosir. */
export function unitPriceForQty(
  item: Pick<CartItem, "unitPrice" | "tiers">,
  qty: number,
): number {
  let price = item.unitPrice;
  const sorted = [...item.tiers].sort((a, b) => a.minQty - b.minQty);
  for (const t of sorted) {
    if (qty >= t.minQty) price = t.pricePerUnit;
  }
  return price;
}

export function cartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + unitPriceForQty(i, i.qty) * i.qty, 0);
}
