import Link from "next/link";
import { CartBadge } from "@/components/cart/cart-badge";

// Nav strip horizontal — hanya desktop; mobile memakai bottom navigation.
const NAV_LINKS = [
  { href: "/#kategori", label: "Kategori" },
  { href: "/#flash-sale", label: "Flash Sale" },
  { href: "/#produk", label: "Semua Produk" },
  { href: "/keranjang", label: "Keranjang" },
  { href: "/pesanan", label: "Cek Pesanan" },
];

interface Props {
  storeName?: string;
  tagline?: string;
  whatsapp?: string;
  logoUrl?: string;
}

export function SiteHeader({
  storeName = process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup",
  tagline = "Cup & Packaging Custom",
  whatsapp = process.env.NEXT_PUBLIC_WHATSAPP ?? "",
  logoUrl = "",
}: Props) {
  const waDigits = whatsapp.replace(/\D/g, "");

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2.5 px-4 py-3 md:flex-nowrap">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${storeName} — beranda`}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt=""
              className="h-9 w-9 shrink-0 rounded-lg border border-neutral-200 object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-shopee text-lg font-black leading-none text-white shadow-sm">
              {storeName.trim().charAt(0).toUpperCase() || "B"}
            </span>
          )}
          <span className="flex flex-col leading-none">
            <span className="text-lg font-extrabold tracking-tight text-neutral-900">{storeName}</span>
            <span className="mt-1 text-[10px] font-medium uppercase tracking-widest text-neutral-400">
              {tagline}
            </span>
          </span>
        </Link>

        {/* Search bar — baris sendiri di mobile, sejajar di desktop */}
        <form action="/" method="get" role="search" className="order-3 flex w-full min-w-0 items-center rounded-lg border border-neutral-200 bg-neutral-50 p-0.5 transition-colors focus-within:border-neutral-300 focus-within:bg-white md:order-none md:flex-1">
          <input
            name="q"
            type="search"
            placeholder="Cari cup sablon, paper box, packaging…"
            aria-label="Cari produk"
            className="h-9 min-w-0 flex-1 bg-transparent px-3 text-sm text-neutral-800 outline-none placeholder:text-neutral-400"
          />
          <button
            type="submit"
            aria-label="Cari"
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 sm:px-4"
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
            className="hidden h-10 items-center rounded-lg border border-neutral-200 px-4 text-[13px] font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:text-neutral-900 sm:inline-flex"
          >
            Hubungi Kami
          </Link>
        </div>
      </div>

      {/* Nav putih di bawah header — desktop saja */}
      <nav className="hidden border-t border-neutral-100 bg-white md:block">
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
