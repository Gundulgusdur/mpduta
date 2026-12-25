import Link from "next/link";

const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME ?? "Toko Brand";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="bg-teal-700 py-1 text-center text-[11px] text-white">
        Garansi Retur Jelas · Ongkir Otomatis · Desain disepakati via WhatsApp
      </div>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight text-teal-800">
          {STORE_NAME}
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/" className="text-neutral-700 hover:text-teal-700">
            Katalog
          </Link>
          <Link href="/pesanan" className="text-neutral-700 hover:text-teal-700">
            Cek Pesanan
          </Link>
          <Link href="/admin" className="text-neutral-400 hover:text-teal-700">
            Admin
          </Link>
        </nav>
      </div>
    </header>
  );
}
