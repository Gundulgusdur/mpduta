import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WaFloat } from "@/components/shop/wa-float";
import { BottomNav } from "@/components/shop/bottom-nav";

/** Layout khusus storefront — tidak dipakai area /admin. */
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      {/* Spacer mobile: ruang untuk bottom navigation agar footer tidak tertutup */}
      <div className="h-[72px] md:hidden" aria-hidden />
      <WaFloat />
      <BottomNav />
    </>
  );
}
