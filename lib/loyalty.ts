/**
 * Segmen/loyalitas pelanggan — satu sumber aturan, dipakai storefront
 * (badge) maupun panel admin (filter segmen).
 *
 * Aturan: ≥ {LOYAL_ORDER_THRESHOLD} pesanan ATAU total belanja ≥
 * {LOYAL_SPEND_THRESHOLD} → Loyal; ≥ 2 pesanan → Repeat; selain itu Baru.
 */

export const LOYAL_ORDER_THRESHOLD = 5;
export const LOYAL_SPEND_THRESHOLD = 5_000_000;

export type LoyaltyTier = "BARU" | "REPEAT" | "LOYAL";

export function loyaltyTier(orderCount: number, totalSpend: number): LoyaltyTier {
  if (orderCount >= LOYAL_ORDER_THRESHOLD || totalSpend >= LOYAL_SPEND_THRESHOLD) {
    return "LOYAL";
  }
  if (orderCount >= 2) return "REPEAT";
  return "BARU";
}

export const LOYALTY_TIER_LABEL: Record<LoyaltyTier, string> = {
  BARU: "Order Pertama",
  REPEAT: "Repeat Order",
  LOYAL: "Pelanggan Loyal",
};

/** Kelas Tailwind per tier (dipakai badge pelanggan). */
export const LOYALTY_TIER_TONE: Record<LoyaltyTier, string> = {
  BARU: "border-neutral-200 bg-neutral-50 text-neutral-600",
  REPEAT: "border-shopee/30 bg-shopee-light text-shopee",
  LOYAL: "border-amber-300 bg-amber-50 text-amber-700",
};
