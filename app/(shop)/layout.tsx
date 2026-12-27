import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WaFloat } from "@/components/shop/wa-float";
import { BottomNav } from "@/components/shop/bottom-nav";
import { prisma } from "@/lib/prisma";
import { getSiteDisplay, getStoreProfile } from "@/lib/admin/settings";

/**
 * Layout khusus storefront — tidak dipakai area /admin.
 * Membaca profil toko (nama, tagline, WA, deskripsi), daftar kurir aktif dari DB,
 * serta pengaturan tampilan (nav & footer) dari SiteSetting "tampilan".
 */
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [profile, display] = await Promise.all([getStoreProfile(), getSiteDisplay()]);

  let couriers: string[] = [];
  try {
    const methods = await prisma.shippingMethod.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }],
      select: { courier: true, name: true },
      take: 8,
    });
    couriers = methods.map((m) => m.name);
  } catch {
    couriers = [];
  }

  const storeName = profile.name || process.env.NEXT_PUBLIC_STORE_NAME || "Duta Sablon Cup";
  const whatsapp = profile.whatsapp || process.env.NEXT_PUBLIC_WHATSAPP || "";

  return (
    <>
      <SiteHeader
        storeName={storeName}
        tagline={profile.tagline}
        whatsapp={whatsapp}
        logoUrl={profile.logoUrl}
        navLinks={display.navLinks}
      />
      <div className="flex-1">{children}</div>
      <SiteFooter
        storeName={storeName}
        tagline={profile.tagline}
        description={profile.description}
        logoUrl={profile.logoUrl}
        whatsapp={whatsapp}
        address={profile.address}
        hours={profile.hours}
        mapsUrl={profile.mapsUrl}
        couriers={couriers}
        layanan={display.footerLayanan}
        tentang={display.footerTentang}
        payments={display.footerPayments}
        copyright={display.copyright}
      />
      {/* Spacer mobile: ruang untuk bottom navigation agar footer tidak tertutup */}
      <div className="h-[72px] md:hidden" aria-hidden />
      <WaFloat whatsapp={whatsapp} />
      <BottomNav items={display.bottomNav} />
    </>
  );
}
