import { LOYALTY_TIER_LABEL, LOYALTY_TIER_TONE, type LoyaltyTier } from "@/lib/loyalty";
import { cn } from "@/lib/utils";

/** Badge segmen pelanggan — "Order Pertama" / "Repeat Order" / "Pelanggan Loyal". */
export function CustomerBadge({ tier }: { tier: LoyaltyTier }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-none",
        LOYALTY_TIER_TONE[tier],
      )}
    >
      {tier === "LOYAL" ? "★ " : null}
      {LOYALTY_TIER_LABEL[tier]}
    </span>
  );
}
