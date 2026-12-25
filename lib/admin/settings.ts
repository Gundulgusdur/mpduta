/** Pengaturan toko (SiteSetting key "toko") — dipakai checkout & voucher loyalitas. */

export interface StoreSettings {
  handlingFee: number;
  loyalty: {
    enabled: boolean;
    everyNthOrder: number;
    discountType: "PERCENT" | "FIXED";
    discountValue: number;
    maxDiscount: number | null;
    minPurchase: number | null;
    validDays: number;
  };
}

export const DEFAULT_SETTINGS: StoreSettings = {
  handlingFee: 2000,
  loyalty: {
    enabled: false,
    everyNthOrder: 5,
    discountType: "PERCENT",
    discountValue: 5,
    maxDiscount: 25000,
    minPurchase: 200000,
    validDays: 45,
  },
};
