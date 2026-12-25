import Link from "next/link";
import { CartBadge } from "@/components/cart/cart-badge";

const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup";
const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP ?? "";

const NAV_LINKS = [
  { href: "/#kategori", label: "Kategori" },
  { href: "/#flash-sale", label: "Flash Sale" },
  { href: "/#produk", label: "Semua Produk" },
  { href: "/keranjang", label: "Keranjang" },
  { href: "/pesanan", label: "Cek Pesanan" },
];

export function SiteHeader() {
  const waDigits = WHATSAPP.replace(/\D/g, "");

  return (
    <header className="sticky top-0 z-40 shadow-sm">
      {/* Header oranye ala Shopee */}
      <div className="bg-gradient-to-b from-shopee to-[#ff7337] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2.5 px-4 py-3 md:flex-nowrap">
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label={`${STORE_NAME} — beranda`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-white text-xl font-black leading-none text-shopee shadow-sm">
              {STORE_NAME.trim().charAt(0).toUpperCase() || "B"}
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-lg font-extrabold tracking-tight">{STORE_NAME}</span>
              <span className="mt-1 text-[10px] font-medium uppercase tracking-widest text-white/80">
                Cup &amp; Packaging Custom
              </span>
            </span>
          </Link>

          {/* Search bar */}
          <form action="/" method="get" role="search" className="order-3 flex w-full min-w-0 flex-1 items-center rounded-sm bg-white p-0.5 md:order-none">
            <input
              name="q"
              type="search"
              placeholder="Cari cup sablon, paper box, packaging…"
              aria-label="Cari produk"
              className="h-9 min-w-0 flex-1 bg-transparent px-3 text-sm text-neutral-800 outline-none placeholder:text-neutral-400"
            />
            <button
              type="submit"
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-sm bg-shopee px-3 text-sm font-medium text-white transition-colors hover:bg-shopee-dark sm:px-4"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path strokeLinecap="round" d="m20 20-3.8-3.8" />
              </svg>
              <span className="hidden sm:inline">Cari</span>
            </button>
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            <CartBadge />
            <Link
              href={waDigits ? `https://wa.me/${waDigits}` : "/pesanan"}
              target={waDigits ? "_blank" : undefined}
              rel={waDigits ? "noopener noreferrer" : undefined}
              className="hidden h-10 items-center rounded-sm border border-white/60 px-3 text-xs font-medium text-white transition-colors hover:bg-white/10 sm:inline-flex"
            >
              Hubungi Kami
            </Link>
            <Link
              href="/admin"
              className="hidden h-10 items-center rounded-sm border border-white/60 px-3 text-xs font-medium text-white transition-colors hover:bg-white/10 sm:inline-flex"
            >
              Admin
            </Link>
          </div>
        </div>
      </div>

      {/* Nav putih di bawah header */}
      <nav className="border-b border-neutral-200 bg-white">
        <div className="no-scrollbar mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="whitespace-nowrap px-3 py-2.5 text-[13px] text-neutral-600 transition-colors hover:text-shopee"
            >
              {l.label}
            </Link>
          ))}
          <span className="ml-auto hidden whitespace-nowrap px-3 py-2.5 text-[12px] text-neutral-400 lg:inline">
            🛡️ Garansi retur 3×24 jam · Desain via WhatsApp
          </span>
        </div>
      </nav>
    </header>
  );
}
